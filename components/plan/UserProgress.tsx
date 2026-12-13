"use client";

import { LogoMark } from "../Logo";
import type { OrchestrationEvent } from "@/lib/schemas";

/** User-facing progress: real events, translated into plain language. No transcript, no fake ETA. */
export function UserProgress({ events, onCancel }: { events: OrchestrationEvent[]; onCancel: () => void }) {
  const stages = new Set(events.filter((e) => e.type === "stage").map((e) => (e as { stage: string }).stage));
  const found = events
    .filter((e) => e.type === "findings" || e.type === "review")
    .reduce((n, e) => n + (e.type === "findings" ? e.findings.filter((f) => f.severity !== "minor").length : e.type === "review" ? e.issues.length : 0), 0);
  const revisions = events.filter((e) => e.type === "revision").length;
  const tasks = events.find((e) => e.type === "tasks") as { tasks: unknown[] } | undefined;
  const steps = [
    { key: "plan", label: "Understanding your occasion", done: stages.has("source") || stages.has("execute"), note: tasks ? `${tasks.tasks.length} planning tasks set` : "" },
    { key: "source", label: "Finding real prices, products and vendors", done: stages.has("execute"), note: "" },
    { key: "execute", label: "Drafting your schedule, budget and checklist", done: stages.has("check"), note: "" },
    { key: "check", label: "Checking every number and timing", done: stages.has("revise") || stages.has("final") || events.filter((e) => e.type === "review").length > 0, note: found ? `${found} things to improve so far` : "" },
    { key: "revise", label: "Fixing what we found", done: stages.has("final"), note: revisions ? `${revisions} round${revisions > 1 ? "s" : ""} of fixes` : "only if needed" },
  ];
  const current = steps.findIndex((s) => !s.done);
  return (
    <div className="rise-in rounded-2xl border border-line bg-white p-5 shadow-[0_8px_24px_-12px_rgba(26,28,41,.18)]" aria-live="polite">
      <div className="flex items-center gap-4">
        <span className="relative">
          <LogoMark size={52} className="breathe" />
        </span>
        <div className="flex-1">
          <p className="display text-2xl font-bold">Planning your event…</p>
          <p className="text-ink-2">Usually under a minute. Each step below updates as it actually happens.</p>
        </div>
        <button onClick={onCancel} className="rounded-lg border border-line px-3 py-1.5 text-sm font-bold hover:border-critic hover:text-critic">
          Cancel
        </button>
      </div>
      <ol className="mt-5 space-y-3">
        {steps.map((s, i) => {
          const active = i === current;
          return (
            <li key={s.key} className="flex items-center gap-3">
              <span
                aria-hidden
                className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${s.done ? "bg-validator text-white" : active ? "border-2 border-ink text-ink" : "border border-line text-ink-3"}`}
              >
                {s.done ? "✓" : active ? <span className="pulse-dot">●</span> : i + 1}
              </span>
              <span className={`flex-1 ${s.done ? "text-ink" : active ? "font-bold text-ink" : "text-ink-3"}`}>
                {s.label}
                <span className="sr-only">{s.done ? " (done)" : active ? " (in progress)" : ""}</span>
              </span>
              {s.note && <span className="text-sm text-ink-3">{s.note}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
