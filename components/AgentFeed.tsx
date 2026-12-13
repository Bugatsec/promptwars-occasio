"use client";

import { useEffect, useRef } from "react";
import type { AgentName, OrchestrationEvent, Stage } from "@/lib/schemas";

export const AGENTS: Record<AgentName, { name: string; role: string; initial: string; text: string; bg: string; ring: string }> = {
  mastermind: { name: "Mastermind", role: "Breaks the event into tasks", initial: "M", text: "text-mastermind", bg: "bg-mastermind", ring: "border-mastermind" },
  workhorse: { name: "Workhorse", role: "Builds the schedule, budget & checklist", initial: "W", text: "text-workhorse", bg: "bg-workhorse-bright", ring: "border-workhorse-bright" },
  critic: { name: "Devil's Advocate", role: "Audits the plan and sends work back", initial: "D", text: "text-critic", bg: "bg-critic", ring: "border-critic" },
  validator: { name: "Code checks", role: "Deterministic rules, no AI", initial: "✓", text: "text-validator", bg: "bg-validator", ring: "border-validator" },
  system: { name: "Orchestrator", role: "Runs the loop", initial: "•", text: "text-ink-2", bg: "bg-ink-2", ring: "border-ink-2" },
};

const STAGES: { key: Stage; label: string }[] = [
  { key: "plan", label: "Plan" },
  { key: "source", label: "Source" },
  { key: "execute", label: "Build" },
  { key: "check", label: "Check" },
  { key: "review", label: "Audit" },
  { key: "revise", label: "Revise" },
  { key: "final", label: "Verdict" },
];

export function StageStepper({ events, running }: { events: OrchestrationEvent[]; running: boolean }) {
  const reached = new Set(events.filter((e) => e.type === "stage").map((e) => (e as { stage: Stage }).stage));
  const current = [...events].reverse().find((e) => e.type === "stage") as { stage: Stage } | undefined;
  const revised = events.filter((e) => e.type === "revision").length;
  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-2 text-sm" aria-label="Planning progress">
      {STAGES.map((s, i) => {
        const done = reached.has(s.key) && current?.stage !== s.key;
        const active = running && current?.stage === s.key;
        const skipped = s.key === "revise" && !reached.has("revise") && reached.has("final");
        return (
          <li key={s.key} className="flex items-center gap-1">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-bold ${
                active ? "border-ink bg-ink text-white" : done || (s.key === "final" && reached.has("final")) ? "border-line bg-white text-ink" : "border-dashed border-line text-ink-3"
              }`}
              aria-current={active ? "step" : undefined}
            >
              <span aria-hidden>{active ? <span className="pulse-dot">●</span> : done || reached.has(s.key) ? "✓" : i + 1}</span>
              {s.label}
              {s.key === "revise" && revised > 0 && <span className="font-normal">×{revised}</span>}
              {skipped && <span className="font-normal text-ink-3">(not needed)</span>}
            </span>
            {i < STAGES.length - 1 && <span className="text-ink-3" aria-hidden>›</span>}
          </li>
        );
      })}
    </ol>
  );
}

function Avatar({ agent }: { agent: AgentName }) {
  const a = AGENTS[agent];
  return (
    <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full ${a.bg} display text-sm font-bold text-white`}>
      {a.initial}
    </span>
  );
}

const sevStyle: Record<string, string> = {
  critical: "bg-critic text-white",
  major: "bg-critic-soft text-critic",
  minor: "bg-paper text-ink-2 border border-line",
};

export function SeverityTag({ s }: { s: string }) {
  return <span className={`rounded px-1.5 py-0.5 text-xs font-bold ${sevStyle[s] ?? ""}`}>{s}</span>;
}

export function SourceTag({ source }: { source: "code" | "ai" }) {
  return source === "code" ? (
    <span className="rounded bg-validator-soft px-1.5 py-0.5 text-xs font-bold text-validator" title="Verified by deterministic code">
      code-verified
    </span>
  ) : (
    <span className="rounded bg-critic-soft px-1.5 py-0.5 text-xs font-bold text-critic" title="Judgement by the Devil's Advocate AI">
      AI judgement
    </span>
  );
}

function EventBody({ e }: { e: OrchestrationEvent }) {
  switch (e.type) {
    case "stage":
      return <p className="font-bold">{e.message}</p>;
    case "log":
      return <p className={e.level === "warn" ? "text-workhorse" : e.level === "success" ? "text-validator" : ""}>{e.message}</p>;
    case "tasks":
      return (
        <div>
          <p className="mb-2">{e.summary}</p>
          <p className="mb-1 font-bold">Assigned {e.tasks.length} tasks to Workhorse:</p>
          <ul className="space-y-1">
            {e.tasks.map((t) => (
              <li key={t.id} className="flex gap-2">
                <span className="w-7 shrink-0 font-bold text-mastermind">{t.id}</span>
                <span>
                  {t.title}
                  {t.dependsOn.length > 0 && <span className="text-ink-3"> (after {t.dependsOn.join(", ")})</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      );
    case "findings": {
      const serious = e.findings.filter((f) => f.severity !== "minor");
      return (
        <div>
          <p>
            Ran 11 rule groups on budget arithmetic, timings and deadlines.{" "}
            {e.findings.length === 0 ? (
              <strong className="text-validator">All passed.</strong>
            ) : (
              <strong className={serious.length ? "text-critic" : "text-ink"}>
                {serious.length} blocking, {e.findings.length - serious.length} minor.
              </strong>
            )}
          </p>
          {e.findings.length > 0 && (
            <ul className="mt-1.5 space-y-1">
              {e.findings.map((f, i) => (
                <li key={i} className="flex flex-wrap items-baseline gap-1.5">
                  <SeverityTag s={f.severity} />
                  <span>{f.message}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    }
    case "review":
      return (
        <div>
          <p>{e.summary}</p>
          {e.issues.length > 0 ? (
            <ul className="mt-1.5 space-y-1">
              {e.issues.map((iss, i) => (
                <li key={i} className="flex flex-wrap items-baseline gap-1.5">
                  <SeverityTag s={iss.severity} />
                  <span>
                    {iss.description} <span className="text-ink-3">({iss.taskId})</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 font-bold text-validator">No new objections.</p>
          )}
        </div>
      );
    case "revision":
      return (
        <div>
          <p className="font-bold">Revised {e.tasks.join(", ")}:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {e.changes.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      );
    case "error":
      return <p className="font-bold text-critic">{e.message}</p>;
    default:
      return null;
  }
}

function agentOf(e: OrchestrationEvent): AgentName {
  if ("agent" in e) return e.agent;
  return "system";
}

export function AgentFeed({ events, running }: { events: OrchestrationEvent[]; running: boolean }) {
  const end = useRef<HTMLDivElement>(null);
  const visible = events.filter((e) => e.type !== "result");
  useEffect(() => {
    if (running) end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [visible.length, running]);

  return (
    <div>
      <ol className="space-y-3" aria-live="polite" aria-relevant="additions" aria-label="Agent activity">
        {visible.map((e, i) => {
          const agent = agentOf(e);
          const a = AGENTS[agent];
          return (
            <li key={i} className="flex gap-3">
              <Avatar agent={agent} />
              <div className={`min-w-0 flex-1 rounded-xl border-l-4 ${a.ring} bg-white px-3 py-2 text-[15px] shadow-[0_1px_0_var(--color-line)]`}>
                <div className="mb-0.5 flex items-baseline justify-between gap-2 text-xs">
                  <span className={`font-bold ${a.text}`}>
                    {a.name}
                    {"round" in e && e.round ? <span className="font-normal text-ink-3"> · round {e.round}</span> : null}
                  </span>
                  <span className="tabular-nums text-ink-3">{(e.t / 1000).toFixed(1)}s</span>
                </div>
                <EventBody e={e} />
              </div>
            </li>
          );
        })}
        {running && (
          <li className="flex items-center gap-3 pl-11 text-sm text-ink-3">
            <span className="pulse-dot" aria-hidden>
              ●
            </span>
            Waiting for the next agent response…
          </li>
        )}
      </ol>
      <div ref={end} />
    </div>
  );
}
