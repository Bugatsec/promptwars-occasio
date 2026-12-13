import { z } from "zod";
import { PROFILE_IDS } from "./profiles";
import { MAX_EVENT_HORIZON_DAYS, MONEY_TOLERANCE } from "./config";

/* ------------------------------------------------------------------ */
/* User input                                                          */
/* ------------------------------------------------------------------ */

export const CURRENCIES = ["INR", "USD", "EUR", "GBP"] as const;

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const EventInputSchema = z.object({
  eventType: z.string().trim().min(2, "Describe the event type").max(80),
  eventDate: isoDate,
  budget: z.number().finite().positive("Budget must be greater than 0").max(1_000_000_000),
  guests: z.number().int("Guests must be a whole number").min(1).max(100_000),
  currency: z.enum(CURRENCIES).default("INR"),
  // optional context
  location: z.string().trim().max(120).optional().default(""),
  durationDays: z.number().int().min(1).max(7).optional().default(1),
  startTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM")
    .optional()
    .default("10:00"),
  endTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM")
    .optional()
    .default("18:00"),
  preferences: z.string().trim().max(400).optional().default(""),
  // Event Intelligence Profile + category-specific optional inputs
  category: z.enum(PROFILE_IDS).optional(),
  traditions: z.string().trim().max(400).optional().default(""),
  functions: z.array(EventFunctionSchema()).max(10).optional().default([]),
  outstationGuests: z.number().int().min(0).max(100_000).optional().default(0),
  needsTransport: z.boolean().optional().default(false),
  familyRoles: z.string().trim().max(400).optional().default(""),
  trackVendorPayments: z.boolean().optional().default(false),
  // hampers & giveaways
  wantsHampers: z.boolean().optional().default(false),
  hamperCount: z.number().int().min(0).max(100_000).optional().default(0),
  hamperNotes: z.string().trim().max(300).optional().default(""),
  // Occasio 2.0: also search the web for vendors (needs TAVILY_API_KEY + GROQ_API_KEY on the server)
  liveLookup: z.boolean().optional(),
});
export type EventInput = z.infer<typeof EventInputSchema>;
export type EventFunction = EventInput["functions"][number];

function EventFunctionSchema() {
  return z.object({
    name: z.string().trim().min(1, "Name each function").max(40),
    day: z.number().int().min(1).max(7),
    guests: z.number().int().min(1).max(100_000),
    budget: z.number().finite().min(0).max(1_000_000_000).optional(),
  });
}

/** Cross-field checks that need "today" or span several fields. */
export function checkInputConsistency(input: EventInput, today: string): string[] {
  const errors = checkInputDates(input, today);
  const names = new Set<string>();
  let fnBudget = 0;
  for (const f of input.functions) {
    const key = f.name.toLowerCase();
    if (names.has(key)) errors.push(`Function "${f.name}" is listed twice.`);
    names.add(key);
    if (f.day > input.durationDays) errors.push(`"${f.name}" is on day ${f.day}, but the event lasts ${input.durationDays} day(s).`);
    if (f.guests > input.guests) errors.push(`"${f.name}" has more guests (${f.guests}) than the total guest count (${input.guests}).`);
    fnBudget += f.budget ?? 0;
  }
  if (fnBudget > input.budget + MONEY_TOLERANCE) errors.push(`Function budgets add up to ${Math.round(fnBudget)}, which is more than the total budget (${input.budget}).`);
  if (input.outstationGuests > input.guests) errors.push("Out-of-town guests can't exceed total guests.");
  return errors;
}

/** Date checks need "today", so they live outside the static schema. */
export function checkInputDates(input: EventInput, today: string): string[] {
  const errors: string[] = [];
  if (input.eventDate < today) errors.push("Event date is in the past.");
  const max = addDays(today, MAX_EVENT_HORIZON_DAYS);
  if (input.eventDate > max) errors.push("Event date must be within 2 years.");
  if (Number.isNaN(Date.parse(input.eventDate + "T00:00:00Z")))
    errors.push("Event date is not a real calendar date.");
  if (toMinutes(input.endTime) <= toMinutes(input.startTime))
    errors.push("Daily end time must be after start time.");
  return errors;
}

/* ------------------------------------------------------------------ */
/* Agent 1: Mastermind                                                 */
/* ------------------------------------------------------------------ */

export const TASK_CATEGORIES = ["schedule", "budget", "checklist", "logistics", "risk"] as const;

export const TaskSchema = z.object({
  id: z.string().min(1).max(12),
  title: z.string().min(1).max(100),
  category: z.enum(TASK_CATEGORIES),
  description: z.string().min(1).max(500),
  deliverables: z.array(z.string().max(200)).min(1).max(6),
  dependsOn: z.array(z.string().max(12)).max(8),
  constraints: z.array(z.string().max(200)).max(6),
});
export type Task = z.infer<typeof TaskSchema>;

export const TaskPlanSchema = z.object({
  eventSummary: z.string().max(600),
  keyRequirements: z.array(z.string().max(200)).min(1).max(10),
  tasks: z.array(TaskSchema).min(3).max(10),
});
export type TaskPlan = z.infer<typeof TaskPlanSchema>;

/* ------------------------------------------------------------------ */
/* Agent 2: Workhorse                                                  */
/* ------------------------------------------------------------------ */

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");

export const ScheduleItemSchema = z.object({
  id: z.string().min(1).max(16),
  taskId: z.string().max(12),
  day: z.number().int().min(1).max(7),
  start: hhmm,
  end: hhmm,
  title: z.string().min(1).max(120),
  details: z.string().max(300),
  location: z.string().max(120),
  exclusive: z.boolean(),
  function: z.string().max(40).default(""),
});
export type ScheduleItem = z.infer<typeof ScheduleItemSchema>;

export const BudgetLineSchema = z.object({
  id: z.string().min(1).max(16),
  taskId: z.string().max(12),
  category: z.string().min(1).max(60),
  item: z.string().min(1).max(120),
  amount: z.number(),
  basis: z.string().max(200),
  function: z.string().max(40).default(""),
  advance: z.number().default(0),
  /** Occasio 2.0: catalog id when this line is a real listed product or vendor ("" = AI estimate). */
  sourceId: z.string().max(60).default(""),
  /** Units of the cited item (plates, boxes, days…); amount must equal listed price × quantity for products. */
  quantity: z.number().default(1),
});
export type BudgetLine = z.infer<typeof BudgetLineSchema>;

export const ChecklistItemSchema = z.object({
  id: z.string().min(1).max(16),
  taskId: z.string().max(12),
  item: z.string().min(1).max(200),
  priority: z.enum(["high", "medium", "low"]),
  owner: z.string().max(60),
  dueDate: isoDate,
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const RiskSchema = z.object({
  id: z.string().min(1).max(16),
  taskId: z.string().max(12),
  risk: z.string().min(1).max(200),
  likelihood: z.enum(["high", "medium", "low"]),
  impact: z.enum(["high", "medium", "low"]),
  mitigation: z.string().max(300),
});
export type Risk = z.infer<typeof RiskSchema>;

export const HamperSchema = z.object({
  id: z.string().min(1).max(16),
  taskId: z.string().max(12),
  name: z.string().min(1).max(80),
  recipients: z.string().max(120),
  quantity: z.number().int(),
  unitCost: z.number(),
  contents: z.array(z.string().max(60)).max(10),
  function: z.string().max(40).default(""),
  handover: z.string().max(140),
  /** Occasio 2.0: real catalog items inside one hamper (per hamper, not per order). */
  items: z.array(z.object({ sourceId: z.string().max(60), qty: z.number().int().min(1).max(20) })).max(10).default([]),
});
export type Hamper = z.infer<typeof HamperSchema>;

export const EventPlanSchema = z.object({
  schedule: z.array(ScheduleItemSchema).max(60),
  budget: z.object({
    lines: z.array(BudgetLineSchema).max(40),
    contingency: z.number(),
  }),
  checklist: z.array(ChecklistItemSchema).max(60),
  risks: z.array(RiskSchema).max(20),
  hampers: z.array(HamperSchema).max(12).default([]),
  assumptions: z.array(z.string().max(250)).max(15),
});
export type EventPlan = z.infer<typeof EventPlanSchema>;

/** Partial plan returned during a targeted revision. */
export const RevisionSchema = z.object({
  schedule: z.array(ScheduleItemSchema).max(60),
  budgetLines: z.array(BudgetLineSchema).max(40),
  contingency: z.number(),
  checklist: z.array(ChecklistItemSchema).max(60),
  risks: z.array(RiskSchema).max(20),
  hampers: z.array(HamperSchema).max(12).default([]),
  assumptions: z.array(z.string().max(250)).max(15),
  changeSummary: z.array(z.string().max(250)).max(15),
});
export type Revision = z.infer<typeof RevisionSchema>;

/* ------------------------------------------------------------------ */
/* Agent 3: Devil's Advocate + validation                              */
/* ------------------------------------------------------------------ */

export const SEVERITIES = ["critical", "major", "minor"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const CriticIssueSchema = z.object({
  taskId: z.string().max(12),
  severity: z.enum(SEVERITIES),
  area: z.enum(["budget", "schedule", "checklist", "logistics", "guests", "risk", "completeness"]),
  description: z.string().min(1).max(300),
  evidence: z.string().max(300),
  suggestedFix: z.string().max(300),
});
export type CriticIssue = z.infer<typeof CriticIssueSchema>;

export const CriticReviewSchema = z.object({
  summary: z.string().max(500),
  issues: z.array(CriticIssueSchema).max(12),
  compromises: z.array(z.string().max(250)).max(8),
});
export type CriticReview = z.infer<typeof CriticReviewSchema>;

/** Output of a deterministic validator. */
export type ValidationFinding = {
  code: string; // stable rule id e.g. BUDGET_OVER_LIMIT
  severity: Severity;
  taskId: string; // "" when not attributable
  message: string;
  evidence: string;
  suggestedFix: string;
  kind: "rule" | "heuristic"; // heuristic = measurable proxy, not proof
};

export type IssueStatus = "open" | "resolved" | "unresolved";

export type Issue = {
  id: string;
  round: number;
  source: "code" | "ai";
  rule?: string;
  taskId: string;
  severity: Severity;
  area: string;
  description: string;
  evidence: string;
  suggestedFix: string;
  status: IssueStatus;
  resolvedInRound?: number;
};

export type FinalStatus = "validated" | "compromises" | "unresolved";

/* ------------------------------------------------------------------ */
/* Orchestration events (streamed to the UI as NDJSON)                 */
/* ------------------------------------------------------------------ */

export type AgentName = "mastermind" | "workhorse" | "critic" | "validator" | "system";

export type Stage = "plan" | "source" | "execute" | "check" | "review" | "revise" | "final";

export type RoundRecord = {
  round: number;
  codeFindings: ValidationFinding[];
  aiIssues: CriticIssue[];
  criticSummary: string;
  revisedTasks: string[];
  changeSummary: string[];
};

export type PlanResult = {
  input: EventInput;
  taskPlan: TaskPlan;
  plan: EventPlan;
  status: FinalStatus;
  statusReason: string;
  issues: Issue[];
  rounds: RoundRecord[];
  compromises: string[];
  totals: { allocated: number; contingency: number; total: number; remaining: number };
  llmCalls: number;
  model: string;
  durationMs: number;
  /** Occasio 2.0: real listings offered to the planners and cited in the plan (absent on older saved plans). */
  sourcing?: Sourcing;
};

/** Catalog context for a plan: the city's vendor shortlist and the products the plan may cite. */
export type Sourcing = {
  city: string | null;
  vendors: import("./catalog/schema").Vendor[];
  products: import("./catalog/schema").Product[];
  suggestedHamper: { items: { sourceId: string; qty: number }[]; total: number; budget: number } | null;
  corrections: string[];
  /** Live web lookup for this run, when it ran. */
  live?: import("./live").LiveSummary;
};

export type OrchestrationEvent =
  | { type: "stage"; stage: Stage; agent: AgentName; message: string; round?: number; t: number }
  | { type: "tasks"; agent: "mastermind"; tasks: Task[]; summary: string; t: number }
  | { type: "log"; agent: AgentName; message: string; level?: "info" | "warn" | "success"; t: number }
  | { type: "findings"; agent: "validator"; round: number; findings: ValidationFinding[]; t: number }
  | { type: "review"; agent: "critic"; round: number; issues: CriticIssue[]; summary: string; t: number }
  | { type: "revision"; agent: "workhorse"; round: number; tasks: string[]; changes: string[]; t: number }
  | { type: "result"; result: PlanResult; t: number }
  | { type: "error"; message: string; retryable: boolean; t: number };

/* ------------------------------------------------------------------ */
/* small shared helpers                                                */
/* ------------------------------------------------------------------ */

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function addDays(isoDay: string, days: number): string {
  const d = new Date(isoDay + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
