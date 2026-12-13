/**
 * Orchestration engine: explicit state and a bounded correction loop.
 *
 *   input → Mastermind (tasks) → Workhorse (plan) → [code checks → Devil's Advocate → revise affected tasks] × ≤ 2 → verdict
 *
 * The verdict is computed in code from the issues still open, never asserted by a model.
 */
import type { ZodType } from "zod";
import {
  type CriticReview,
  type EventInput,
  type EventPlan,
  type FinalStatus,
  type Issue,
  type OrchestrationEvent,
  type PlanResult,
  type RoundRecord,
  type Sourcing,
  type Task,
  type TaskPlan,
  CriticReviewSchema,
  EventPlanSchema,
  RevisionSchema,
  TaskPlanSchema,
} from "./schemas";
import { type LLM, LLMError, generateStructured } from "./llm";
import { affectedTasks, budgetTotals, fmtMoney, runAllValidators, validateTaskGraph } from "./validators";
import { MASTERMIND_SYSTEM, mastermindUser } from "./prompts/mastermind";
import { WORKHORSE_REVISE_SYSTEM, WORKHORSE_SYSTEM, workhorseReviseUser, workhorseUser } from "./prompts/workhorse";
import { CRITIC_SYSTEM, criticUser } from "./prompts/critic";
import { PROFILES, guessProfile, profileForPrompt } from "./profiles";
import { MAX_REVISION_ROUNDS, PLAN_TIME_BUDGET_MS } from "./config";
import { IssueLedger } from "./issueLedger";
import { keptItems, mergeRevision, planForRevision, sortPlan } from "./planMerge";
import { type Catalog, getCatalog } from "./catalog";
import { buildSourcing, sourcingForPrompt } from "./catalog/sourcing";
import { normalizeSourced } from "./catalog/normalize";
import { type LiveSummary, ScoutOutputSchema, liveLookup } from "./live";
import type { SearchFn } from "./live/search";

export { MAX_REVISION_ROUNDS, LLMError };
export { mergeRevision, renumber } from "./planMerge";

export type OrchestratorOptions = {
  llm: LLM;
  today: string;
  emit: (e: OrchestrationEvent) => void;
  /** Soft wall-clock budget; when exceeded no further revision rounds start. */
  timeBudgetMs?: number;
  now?: () => number;
  /** Real-listing catalog (defaults to the bundled data; tests pass fixtures). */
  catalog?: Catalog;
  /** Backup model (open-weight, e.g. Groq) used only when the primary returns a retryable failure such as a rate limit. */
  backup?: LLM;
  /** Live lookup: web search + a scout model that reads the results. Both are needed; otherwise it stays off. */
  search?: SearchFn;
  scout?: LLM;
};

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type Agent = "mastermind" | "workhorse" | "critic" | "scout";

/** Everything one orchestration run shares between its steps. */
type Run = {
  input: EventInput;
  today: string;
  inputJson: string;
  profileJson: string;
  catalog: Catalog;
  sourcing: Sourcing;
  catalogJson: string;
  emit: (e: DistributiveOmit<OrchestrationEvent, "t">) => void;
  call: <T>(agent: Agent, system: string, user: string, schema: ZodType<T>, temperature?: number) => Promise<T>;
  calls: () => number;
};

const json = (v: unknown) => JSON.stringify(v);

/* ------------------------------------------------------------------ */
/* Steps                                                               */
/* ------------------------------------------------------------------ */

/** Step 1: Mastermind's task graph, validated in code (re-plan once, then prune bad edges deterministically). */
async function planTasks(run: Run): Promise<TaskPlan> {
  const { input } = run;
  run.emit({ type: "stage", stage: "plan", agent: "mastermind", message: `Analysing a ${input.eventType} for ${input.guests} guests on ${input.eventDate}` });
  const profile = PROFILES[input.category ?? "custom"];
  run.emit({
    type: "log",
    agent: "system",
    message: `Loaded the "${profile.label}" planning profile${input.functions.length ? ` with ${input.functions.length} functions over ${input.durationDays} day(s)` : ""}.`,
  });

  const prompt = mastermindUser(run.inputJson, run.today, run.profileJson);
  let taskPlan = await run.call("mastermind", MASTERMIND_SYSTEM, prompt, TaskPlanSchema, 0.5);
  let errors = validateTaskGraph(taskPlan.tasks);
  if (errors.length) {
    run.emit({ type: "log", agent: "validator", level: "warn", message: `Task graph rejected: ${errors.join("; ")}. Re-planning.` });
    taskPlan = await run.call("mastermind", MASTERMIND_SYSTEM, `${prompt}\n\nYour previous task graph was invalid: ${errors.join("; ")}. Fix the ids/dependencies.`, TaskPlanSchema, 0.3);
    errors = validateTaskGraph(taskPlan.tasks);
    if (errors.length) {
      taskPlan = pruneInvalidEdges(taskPlan);
      run.emit({ type: "log", agent: "validator", level: "warn", message: "Removed invalid dependency edges in code to keep the graph acyclic." });
    }
  }
  run.emit({ type: "tasks", agent: "mastermind", tasks: taskPlan.tasks, summary: taskPlan.eventSummary });
  return taskPlan;
}

/** Keep only dependencies on known, earlier tasks: guarantees an acyclic graph. */
function pruneInvalidEdges(taskPlan: TaskPlan): TaskPlan {
  const order = new Map(taskPlan.tasks.map((t, i) => [t.id, i]));
  return {
    ...taskPlan,
    tasks: taskPlan.tasks.map((t) => ({ ...t, dependsOn: t.dependsOn.filter((d) => order.has(d) && order.get(d)! < order.get(t.id)!) })),
  };
}

/** Step 1b: pick the real listings this event can use (code), plus an optional live web lookup for vendors. */
async function sourceListings(run: Run, live: { search?: SearchFn; enabled: boolean }): Promise<void> {
  run.emit({ type: "stage", stage: "source", agent: "system", message: "Finding real prices: vendors in the city and branded products for the budget" });
  const s = run.sourcing;
  const city = s.city ?? run.input.location.split(",")[0].trim();
  if (live.search && live.enabled && city) {
    run.emit({ type: "log", agent: "system", message: `Live lookup: searching the web for venues, caterers, decorators and photographers in ${city}…` });
    const { vendors, summary } = await liveLookup(
      { city, guests: run.input.guests, today: run.today },
      { search: live.search, extract: (system, user) => run.call("scout", system, user, ScoutOutputSchema, 0.1) },
    );
    s.live = summary;
    if (vendors.length) {
      s.vendors.push(...vendors);
      run.catalog = { ...run.catalog, vendors: [...run.catalog.vendors, ...vendors] };
      run.catalogJson = sourcingForPrompt(s);
    }
    run.emit({ type: "log", agent: "validator", level: summary.error ? "warn" : vendors.length ? "success" : "info", message: liveMessage(summary) });
  }
  const parts = [
    s.city ? `${s.vendors.filter((v) => !v.live).length} listed vendors in ${s.city}` : "no catalog vendor listings for this city yet",
    s.live?.verified ? `${s.live.verified} verified live listing(s)` : "",
    `${s.products.length} listed products`,
    s.suggestedHamper ? `a starter hamper at ₹${Math.round(s.suggestedHamper.total).toLocaleString("en-IN")} of ₹${s.suggestedHamper.budget.toLocaleString("en-IN")} per hamper` : "",
  ].filter(Boolean);
  if (!s.city && !s.live?.verified) parts.push("vendors stay estimates");
  run.emit({ type: "log", agent: "system", message: `Sourcing: ${parts.join(", ")}.` });
}

function liveMessage(l: LiveSummary): string {
  if (l.error && !l.results) return `Live lookup unavailable (${l.error}); continuing with the catalog.`;
  const dropped = l.dropped.length ? ` Dropped ${l.dropped.length}: ${l.dropped.slice(0, 3).join("; ")}${l.dropped.length > 3 ? "; …" : ""}.` : "";
  return `Live lookup: ${l.queries} searches, ${l.results} pages read, scout proposed ${l.proposed}, code verified ${l.verified} (name, price and city found on the page).${dropped}${l.error ? ` Note: ${l.error}.` : ""}`;
}

/** Recompute every sourced amount from the catalog and report what changed. */
function applyListedPrices(run: Run, plan: EventPlan): EventPlan {
  const { plan: fixed, corrections } = normalizeSourced(plan, run.catalog);
  if (corrections.length) {
    run.sourcing.corrections.push(...corrections);
    run.emit({ type: "log", agent: "validator", level: "warn", message: `Corrected ${corrections.length} amount(s) to the listed prices: ${corrections.slice(0, 3).join("; ")}${corrections.length > 3 ? "; …" : ""}` });
  }
  return fixed;
}

/** Step 2: Workhorse executes every task into a full plan. */
async function draftPlan(run: Run, taskPlanJson: string, taskCount: number): Promise<EventPlan> {
  run.emit({ type: "stage", stage: "execute", agent: "workhorse", message: `Executing ${taskCount} tasks` });
  const plan = applyListedPrices(run, sortPlan(await run.call("workhorse", WORKHORSE_SYSTEM, workhorseUser(run.inputJson, taskPlanJson, run.today, run.profileJson, run.catalogJson), EventPlanSchema, 0.5)));
  const totals = budgetTotals(plan, run.input.budget);
  run.emit({
    type: "log",
    agent: "workhorse",
    message: `Drafted ${plan.schedule.length} schedule slots, ${plan.budget.lines.length} budget lines (${fmtMoney(totals.total, run.input.currency)} incl. reserve), ${plan.checklist.length} checklist items, ${plan.risks.length} risks${plan.hampers.length ? `, ${plan.hampers.length} hamper types` : ""}.`,
  });
  return plan;
}

/** Step 3a: code checks + Devil's Advocate for one round; updates the ledger. */
async function reviewRound(run: Run, round: number, plan: EventPlan, tasks: Task[], taskPlanJson: string, ledger: IssueLedger): Promise<{ record: RoundRecord; review: CriticReview }> {
  run.emit({ type: "stage", stage: "check", agent: "validator", round, message: round === 1 ? "Running deterministic checks" : "Re-validating the entire revised plan" });
  const findings = runAllValidators(plan, run.input, tasks, run.today, run.catalog);
  run.emit({ type: "findings", agent: "validator", round, findings });

  run.emit({ type: "stage", stage: "review", agent: "critic", round, message: round === 1 ? "Devil's Advocate is auditing the draft" : `Devil's Advocate is re-auditing (round ${round})` });
  const previousAi = ledger.open().filter((i) => i.source === "ai");
  const review = await run.call(
    "critic",
    CRITIC_SYSTEM,
    criticUser({
      inputJson: run.inputJson,
      taskPlanJson,
      planJson: json(plan),
      codeFindingsJson: json(findings.map(({ code, severity, message, evidence }) => ({ code, severity, message, evidence }))),
      round,
      previousIssuesJson: json(previousAi.map(({ id, taskId, area, description }) => ({ id, taskId, area, description }))),
      today: run.today,
      profileJson: run.profileJson,
    }),
    CriticReviewSchema,
    0.3,
  );
  run.emit({ type: "review", agent: "critic", round, issues: review.issues, summary: review.summary });

  for (const fixed of ledger.reconcile(round, findings, review.issues)) {
    run.emit({ type: "log", agent: fixed.source === "code" ? "validator" : "critic", level: "success", message: `Resolved: ${fixed.description}` });
  }
  const record: RoundRecord = { round, codeFindings: findings, aiIssues: review.issues, criticSummary: review.summary, revisedTasks: [], changeSummary: [] };
  return { record, review };
}

/** Step 3b: Workhorse rewrites only the flagged tasks and everything that depends on them. */
async function reviseAffected(run: Run, round: number, plan: EventPlan, tasks: Task[], taskPlanJson: string, ledger: IssueLedger, record: RoundRecord): Promise<EventPlan> {
  const flagged = [...new Set(ledger.blocking().map((i) => i.taskId))];
  const revise = affectedTasks(flagged, tasks);
  const toFix = ledger.open().filter((i) => revise.includes(i.taskId));
  const dependents = revise.filter((id) => !flagged.includes(id));
  run.emit({
    type: "stage",
    stage: "revise",
    agent: "workhorse",
    round,
    message: `Revising ${flagged.join(", ")}${dependents.length ? ` + dependent ${dependents.join(", ")}` : ""} to fix ${toFix.length} issue(s)`,
  });
  const rev = await run.call(
    "workhorse",
    WORKHORSE_REVISE_SYSTEM,
    workhorseReviseUser({
      inputJson: run.inputJson,
      taskPlanJson,
      currentPlanJson: json(planForRevision(plan, revise)),
      tasksToRevise: revise,
      issuesJson: json(toFix.map(({ id, source, taskId, severity, description, evidence, suggestedFix }) => ({ id, source, taskId, severity, description, evidence, suggestedFix }))),
      lockedAllocated: plan.budget.lines.filter((l) => !revise.includes(l.taskId)).reduce((s, l) => s + l.amount, 0),
      budget: run.input.budget,
      today: run.today,
      profileJson: run.profileJson,
      keptItems: keptItems(plan, revise),
      catalogJson: run.catalogJson,
    }),
    RevisionSchema,
    0.3,
  );
  record.revisedTasks = revise;
  record.changeSummary = rev.changeSummary;
  run.emit({ type: "revision", agent: "workhorse", round, tasks: revise, changes: rev.changeSummary });
  return applyListedPrices(run, mergeRevision(plan, rev, revise));
}

/** Step 4 (pure): the verdict, computed only from what is still open. */
export function computeVerdict(open: Issue[], unresolved: Issue[], compromises: string[], revisionRounds: number, stoppedForTime: boolean): { status: FinalStatus; statusReason: string } {
  if (unresolved.length) {
    return {
      status: "unresolved",
      statusReason: `${unresolved.length} critical/major issue(s) remain after ${revisionRounds} correction round(s)${stoppedForTime ? " (stopped early: time limit)" : ""}. Review them before relying on this plan.`,
    };
  }
  if (open.length || compromises.length) {
    return { status: "compromises", statusReason: `No blocking issues remain. ${open.length} minor note(s) and ${compromises.length} accepted trade-off(s) are listed below.` };
  }
  return { status: "validated", statusReason: "All deterministic checks passed and Devil's Advocate raised no open issues." };
}

/** Make sure every listing the final plan cites is included (for badges and links in the UI). */
function withCitedListings(s: Sourcing, plan: EventPlan, catalog: Catalog): Sourcing {
  const ids = new Set([...plan.budget.lines.map((l) => l.sourceId), ...(plan.hampers ?? []).flatMap((h) => h.items.map((i) => i.sourceId))].filter(Boolean));
  const products = [...s.products];
  const vendors = [...s.vendors];
  for (const id of ids) {
    const p = catalog.products.find((x) => x.id === id);
    if (p && !products.some((x) => x.id === id)) products.push(p);
    const v = catalog.vendors.find((x) => x.id === id);
    if (v && !vendors.some((x) => x.id === id)) vendors.push(v);
  }
  return { ...s, products, vendors };
}

/* ------------------------------------------------------------------ */
/* Pipeline                                                            */
/* ------------------------------------------------------------------ */

export async function runOrchestration(rawInput: EventInput, opts: OrchestratorOptions): Promise<PlanResult> {
  const now = opts.now ?? Date.now;
  const t0 = now();
  const timeBudget = opts.timeBudgetMs ?? PLAN_TIME_BUDGET_MS;

  // Event Intelligence Profile: explicit category, else a best-effort guess from the event type
  const input: EventInput = { ...rawInput, category: rawInput.category ?? guessProfile(rawInput.eventType) };
  let llmCalls = 0;
  let backupCalls = 0;
  const catalog = opts.catalog ?? getCatalog();
  const sourcing = buildSourcing(input, catalog);
  const emit: Run["emit"] = (e) => opts.emit({ ...e, t: now() - t0 } as OrchestrationEvent);
  const run: Run = {
    input,
    today: opts.today,
    inputJson: json(input),
    profileJson: profileForPrompt(input.category!),
    catalog,
    sourcing,
    catalogJson: sourcingForPrompt(sourcing),
    emit,
    calls: () => llmCalls,
    call: async (agent, system, user, schema, temperature) => {
      const onRepair = (err: string) => {
        llmCalls++;
        emit({ type: "log", agent: agent === "scout" ? "system" : agent, level: "warn", message: `Output failed schema validation (${err.slice(0, 140)}). Asking for a corrected version.` });
      };
      const primary = agent === "scout" ? opts.scout : opts.llm;
      if (!primary) throw new LLMError("No model configured for this step.", false);
      llmCalls++;
      try {
        return await generateStructured(primary, { agent, system, user, schema, temperature }, onRepair);
      } catch (err) {
        if (agent === "scout" || !opts.backup || !(err instanceof LLMError) || !err.retryable) throw err;
        backupCalls++;
        llmCalls++;
        emit({ type: "log", agent: "system", level: "warn", message: `${opts.llm.model} failed (${err.message}). Running this ${agent} step on the backup model ${opts.backup.model}.` });
        try {
          return await generateStructured(opts.backup, { agent, system, user, schema, temperature }, onRepair);
        } catch (backupErr) {
          backupCalls--;
          emit({ type: "log", agent: "system", level: "warn", message: `The backup model could not take this step either (${String((backupErr as Error)?.message ?? backupErr).slice(0, 160)}).` });
          throw err; // report the primary model's failure, which is the real cause
        }
      }
    },
  };

  const taskPlan = await planTasks(run);
  await sourceListings(run, { search: opts.search, enabled: Boolean(opts.search && opts.scout) && (input.liveLookup === true || !sourcing.city) });
  const tasks = taskPlan.tasks;
  const taskPlanJson = json(taskPlan);
  let plan = await draftPlan(run, taskPlanJson, tasks.length);

  const ledger = new IssueLedger(tasks);
  const rounds: RoundRecord[] = [];
  let compromises: string[] = [];
  let stoppedForTime = false;

  for (let round = 1; round <= MAX_REVISION_ROUNDS + 1; round++) {
    const { record, review } = await reviewRound(run, round, plan, tasks, taskPlanJson, ledger);
    rounds.push(record);
    compromises = review.compromises;

    const blocking = ledger.blocking();
    if (blocking.length === 0) {
      emit({ type: "log", agent: "critic", level: "success", message: round === 1 ? "No blocking issues found in the draft." : "All blocking issues are resolved." });
      break;
    }
    if (round > MAX_REVISION_ROUNDS) {
      emit({ type: "log", agent: "system", level: "warn", message: `Correction limit reached (${MAX_REVISION_ROUNDS} rounds). ${blocking.length} blocking issue(s) remain and will be reported.` });
      break;
    }
    if (now() - t0 > timeBudget) {
      stoppedForTime = true;
      emit({ type: "log", agent: "system", level: "warn", message: "Time budget reached; stopping further revisions and reporting remaining issues honestly." });
      break;
    }
    plan = await reviseAffected(run, round, plan, tasks, taskPlanJson, ledger, record);
  }

  const { open, unresolved } = ledger.finalize();
  const { status, statusReason } = computeVerdict(open, unresolved, compromises, rounds.length - 1, stoppedForTime);
  const result: PlanResult = {
    input,
    taskPlan,
    plan,
    status,
    statusReason,
    issues: ledger.issues,
    rounds,
    compromises,
    totals: budgetTotals(plan, input.budget),
    llmCalls: run.calls(),
    model: backupCalls ? `${opts.llm.model} + backup ${opts.backup!.model} (${backupCalls} step${backupCalls === 1 ? "" : "s"})` : opts.llm.model,
    durationMs: now() - t0,
    sourcing: withCitedListings(run.sourcing, plan, run.catalog),
  };
  emit({ type: "stage", stage: "final", agent: "system", message: statusReason });
  return result;
}
