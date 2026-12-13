"use client";

import { useRef, useState } from "react";
import type { PlanResult } from "@/lib/schemas";
import { fmtMoney } from "@/lib/validators";
import { toMarkdown } from "@/lib/exportMarkdown";
import { planToIcs } from "@/lib/ics";
import { SourceTag } from "./AgentFeed";
import { Metric } from "./results/shared";
import { BudgetPanel } from "./results/BudgetPanel";
import { SchedulePanel } from "./results/SchedulePanel";
import { ChecklistPanel } from "./results/ChecklistPanel";
import { HampersPanel } from "./results/HampersPanel";
import { VendorsPanel } from "./results/VendorsPanel";
import { RisksPanel } from "./results/RisksPanel";
import { AuditPanel } from "./results/AuditPanel";
import { PROFILES } from "@/lib/profiles";


const STATUS = {
  validated: { label: "Validated", icon: "✓", cls: "border-validator text-validator", bg: "bg-validator-soft" },
  compromises: { label: "Feasible with compromises", icon: "≈", cls: "border-workhorse-bright text-workhorse", bg: "bg-workhorse-soft" },
  unresolved: { label: "Unresolved constraints", icon: "!", cls: "border-critic text-critic", bg: "bg-critic-soft" },
} as const;

const TABS = [
  { key: "budget", label: "Budget", q: "Can I afford this?" },
  { key: "schedule", label: "Schedule", q: "What happens when?" },
  { key: "checklist", label: "Checklist", q: "What do I prepare?" },
  { key: "risks", label: "Risks", q: "What could go wrong?" },
  { key: "hampers", label: "Hampers", q: "Who gets what?" },
  { key: "vendors", label: "Vendors", q: "Who do I call?" },
  { key: "audit", label: "Audit", q: "What did the AI check?" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

export function Results({ result, onEdit, mode = "judge" }: { result: PlanResult; onEdit: () => void; mode?: "user" | "judge" }) {
  const judge = mode === "judge";
  const tabs = TABS.filter((t) => (judge || t.key !== "audit") && (t.key !== "hampers" || (result.plan.hampers ?? []).length > 0) && (t.key !== "vendors" || !!result.sourcing));
  const [tabState, setTab] = useState<TabKey>("budget");
  const [copied, setCopied] = useState<"" | "ok" | "fail">("");
  const tab: TabKey = tabs.some((t) => t.key === tabState) ? tabState : "budget";
  const st = STATUS[result.status];
  const m = (n: number) => fmtMoney(n, result.input.currency);
  const resolved = result.issues.filter((i) => i.status === "resolved").length;
  const unresolved = result.issues.filter((i) => i.status === "unresolved").length;
  const minorOpen = result.issues.filter((i) => i.status === "open").length;
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toMarkdown(result));
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
    setTimeout(() => setCopied(""), 2500);
  };
  const save = (text: string, type: string, ext: string) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = `${result.input.eventType.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-plan.${ext}`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const download = () => save(toMarkdown(result), "text/markdown", "md");
  const downloadIcs = () => save(planToIcs(result), "text/calendar", "ics");

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const n = (i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
    setTab(tabs[n].key);
    tabRefs.current[n]?.focus();
  };

  return (
    <section aria-label="Your event plan" className="rise-in space-y-5">
      {/* Verdict */}
      <div className={`flex flex-col gap-4 rounded-2xl border ${st.bg} border-line p-5 sm:flex-row sm:items-center`}>
        <div className={`stamp display inline-flex shrink-0 items-center gap-2 self-start rounded-lg border-[3px] ${st.cls} bg-white/70 px-3 py-1.5 text-lg font-extrabold`} role="status">
          <span aria-hidden className="text-xl">{st.icon}</span>
          {st.label}
        </div>
        <div className="text-[15px] text-ink">
          <p>{result.statusReason}</p>
          {unresolved > 0 && (
            <ul className="mt-2 space-y-1">
              {result.issues
                .filter((i) => i.status === "unresolved")
                .map((i) => (
                  <li key={i.id} className="flex flex-wrap items-baseline gap-1.5">
                    <SourceTag source={i.source} />
                    <span className="font-bold">{i.description}</span>
                  </li>
                ))}
            </ul>
          )}
          {unresolved > 0 && judge && (
            <button onClick={() => setTab("audit")} className="no-print mt-2 text-sm font-bold text-critic underline underline-offset-4">
              See evidence and suggested fixes in the Audit tab
            </button>
          )}
        </div>
      </div>

      {judge && (
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-mastermind/25 bg-mastermind/15 text-sm sm:grid-cols-5">
          {[
            ["Model calls", String(result.llmCalls)],
            ["Review rounds", String(result.rounds.length)],
            ["Code findings", String(result.rounds.reduce((n, r) => n + r.codeFindings.length, 0))],
            ["AI issues", String(result.rounds.reduce((n, r) => n + r.aiIssues.length, 0))],
            ["Time", `${(result.durationMs / 1000).toFixed(1)}s`],
          ].map(([k, v]) => (
            <div key={k} className="bg-mastermind-soft px-3 py-2">
              <dt className="text-mastermind/80">{k}</dt>
              <dd className="display text-xl font-bold text-mastermind">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      {/* Overview */}
      <div>
        <h2 className="display text-3xl font-bold text-ink">{result.input.eventType}</h2>
        <p className="mt-1 text-ink-2">
          {new Date(result.input.eventDate + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          {result.input.durationDays > 1 ? ` (${result.input.durationDays} days)` : ""}, {result.input.guests} guests{result.input.location ? `, ${result.input.location}` : ""}
          {result.input.category && <span className="ml-2 rounded-full border border-line bg-white px-2 py-0.5 text-xs font-bold text-ink-2">{PROFILES[result.input.category].label} profile</span>}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
          <Metric label="Planned spend" value={m(result.totals.total)} sub={`of ${m(result.input.budget)}`} />
          <Metric label="Unallocated" value={m(result.totals.remaining)} sub={result.totals.remaining < 0 ? "over budget" : `+ ${m(result.totals.contingency)} reserve`} warn={result.totals.remaining < 0} />
          <Metric label="Per guest" value={m(result.totals.total / result.input.guests)} sub="estimated" />
          <Metric label="Issues fixed" value={String(resolved)} sub={unresolved ? `${unresolved} unresolved` : minorOpen ? `${minorOpen} minor notes` : "none left open"} warn={unresolved > 0} />
        </dl>
      </div>

      <div className="no-print flex flex-wrap gap-2">
        <button onClick={copy} className="rounded-lg border border-line bg-white px-3 py-2 text-sm font-bold hover:border-ink">
          {copied === "ok" ? "Copied as Markdown" : copied === "fail" ? "Copy blocked — use Download" : "Copy plan"}
        </button>
        <button onClick={download} className="rounded-lg border border-line bg-white px-3 py-2 text-sm font-bold hover:border-ink">
          Download .md
        </button>
        <button onClick={downloadIcs} className="rounded-lg border border-line bg-white px-3 py-2 text-sm font-bold hover:border-ink">
          Add to calendar (.ics)
        </button>
        <button onClick={() => window.print()} className="rounded-lg border border-line bg-white px-3 py-2 text-sm font-bold hover:border-ink">
          Print
        </button>
        <button onClick={onEdit} className="rounded-lg border border-line bg-white px-3 py-2 text-sm font-bold hover:border-ink">
          Edit inputs and re-plan
        </button>
      </div>

      {/* Tabs */}
      <div>
        <div role="tablist" aria-label="Plan sections" className="no-print flex gap-1 overflow-x-auto border-b border-line">
          {tabs.map((t, i) => (
            <button
              key={t.key}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              role="tab"
              id={`tab-${t.key}`}
              aria-selected={tab === t.key}
              aria-controls={`panel-${t.key}`}
              tabIndex={tab === t.key ? 0 : -1}
              onClick={() => setTab(t.key)}
              onKeyDown={(e) => onTabKey(e, i)}
              className={`-mb-px shrink-0 border-b-[3px] px-3 py-2 text-left ${tab === t.key ? "border-ink text-ink" : "border-transparent text-ink-3 hover:text-ink"}`}
            >
              <span className="block font-bold">
                {t.label}
                {t.key === "audit" && result.issues.length > 0 && <span className="ml-1 font-normal">({result.issues.length})</span>}
              </span>
              <span className="block text-xs">{t.q}</span>
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="pt-5" tabIndex={0}>
          {tab === "budget" && <BudgetPanel r={result} />}
          {tab === "schedule" && <SchedulePanel r={result} />}
          {tab === "checklist" && <ChecklistPanel r={result} />}
          {tab === "risks" && <RisksPanel r={result} />}
          {tab === "hampers" && <HampersPanel r={result} />}
          {tab === "vendors" && <VendorsPanel r={result} />}
          {tab === "audit" && judge && <AuditPanel r={result} />}
        </div>
      </div>
    </section>
  );
}
