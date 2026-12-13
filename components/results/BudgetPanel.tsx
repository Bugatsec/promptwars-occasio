"use client";

import { useMemo } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { PlanResult } from "@/lib/schemas";
import { fmtMoney } from "@/lib/validators";
import { PALETTE, dayDate } from "./shared";
import { ListingBadge, listedShare } from "./ListingBadge";

export function BudgetPanel({ r }: { r: PlanResult }) {
  const m = (n: number) => fmtMoney(n, r.input.currency);
  const byCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of r.plan.budget.lines) map.set(l.category, (map.get(l.category) ?? 0) + l.amount);
    const rows = [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    if (r.totals.contingency > 0) rows.push({ name: "Contingency reserve", value: r.totals.contingency });
    return rows;
  }, [r]);
  const colorFor = (i: number, name: string) => (name === "Contingency reserve" ? "#6b7088" : PALETTE[i % PALETTE.length]);
  const pct = Math.min(100, (r.totals.total / r.input.budget) * 100);
  const advances = r.plan.budget.lines.reduce((t, l) => t + (l.advance || 0), 0);
  const allocated = r.totals.allocated;
  const showPay = r.input.trackVendorPayments || advances > 0;

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-1 flex justify-between text-sm">
          <span className="font-bold">
            {m(r.totals.total)} planned of {m(r.input.budget)}
          </span>
          <span className={r.totals.remaining < 0 ? "font-bold text-critic" : "text-ink-2"}>
            {r.totals.remaining < 0 ? `${m(-r.totals.remaining)} over budget` : `${m(r.totals.remaining)} unallocated`}
          </span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-line" role="img" aria-label={`${pct.toFixed(0)} percent of budget planned`}>
          <div className={`h-full ${r.totals.remaining < 0 ? "bg-critic" : "bg-ink"}`} style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
        <div className="h-56" role="img" aria-label={`Budget split: ${byCat.map((c) => `${c.name} ${m(c.value)}`).join(", ")}`}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={byCat} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="95%" paddingAngle={1.5} stroke="var(--color-white)" strokeWidth={2} isAnimationActive={false}>
                {byCat.map((c, i) => (
                  <Cell key={c.name} fill={colorFor(i, c.name)} />
                ))}
              </Pie>
              <Tooltip formatter={(v) => m(Number(v))} contentStyle={{ background: "var(--color-white)", border: "1px solid var(--color-line)", borderRadius: 12, color: "var(--color-ink)" }} itemStyle={{ color: "var(--color-ink)" }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="grid min-w-0 content-start gap-1.5 text-sm xl:grid-cols-2">
          {byCat.map((c, i) => (
            <li key={c.name} className="flex items-center gap-2">
              <span aria-hidden className="size-3 shrink-0 rounded-sm" style={{ background: colorFor(i, c.name) }} />
              <span className="min-w-0 flex-1">{c.name}</span>
              <span className="tabular-nums font-bold">{m(c.value)}</span>
              <span className="w-10 text-right tabular-nums text-ink-3">{((c.value / r.input.budget) * 100).toFixed(0)}%</span>
            </li>
          ))}
        </ul>
      </div>

      {r.sourcing && (
        <p className="rounded-xl bg-validator-soft px-4 py-3 text-sm text-ink ring-1 ring-validator/25">
          <strong className="text-validator">{m(listedShare(r.plan.budget.lines, r.sourcing))}</strong> of {m(allocated)} planned spend is backed by real listings
          {r.sourcing.city ? ` in ${r.sourcing.city}` : ""}
          {r.sourcing.corrections.length > 0 && <> · {r.sourcing.corrections.length} amount(s) were corrected to the listed price</>}.
        </p>
      )}

      <FunctionBudget r={r} />

      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-sm">
          <caption className="sr-only">Itemised budget</caption>
          <thead className="bg-paper text-left text-ink-2">
            <tr>
              <th className="px-3 py-2">Item</th>
              <th className="px-3 py-2">How it was priced</th>
              {showPay && <th className="px-3 py-2 text-right">Advance</th>}
              {showPay && <th className="px-3 py-2 text-right">Balance</th>}
              <th className="px-3 py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {r.plan.budget.lines.map((l) => (
              <tr key={l.id} className="border-t border-line align-top">
                <td className="px-3 py-2">
                  <span className="font-bold">{l.item}</span>
                  <span className="block text-xs text-ink-3">
                    {l.category}
                    {l.function ? ` · ${l.function}` : ""}
                  </span>
                </td>
                <td className="px-3 py-2 text-ink-2">
                  <ListingBadge sourceId={l.sourceId} sourcing={r.sourcing} currency={r.input.currency} quantity={l.quantity} />
                  <span className="mt-1 block">{l.basis}</span>
                </td>
                {showPay && <td className="px-3 py-2 text-right tabular-nums">{m(l.advance)}</td>}
                {showPay && <td className="px-3 py-2 text-right tabular-nums">{m(l.amount - l.advance)}</td>}
                <td className="px-3 py-2 text-right tabular-nums font-bold">{m(l.amount)}</td>
              </tr>
            ))}
            <tr className="border-t border-line">
              <td className="px-3 py-2 font-bold">Contingency reserve</td>
              <td className="px-3 py-2 text-ink-2">{((r.totals.contingency / r.input.budget) * 100).toFixed(1)}% of budget, held for surprises</td>
              {showPay && <td />}
              {showPay && <td />}
              <td className="px-3 py-2 text-right tabular-nums font-bold">{m(r.totals.contingency)}</td>
            </tr>
            <tr className="border-t-2 border-ink">
              <td className="px-3 py-2 font-bold" colSpan={2}>
                Total
              </td>
              {showPay && <td className="px-3 py-2 text-right tabular-nums font-bold">{m(advances)}</td>}
              {showPay && <td className="px-3 py-2 text-right tabular-nums font-bold">{m(allocated - advances)}</td>}
              <td className="px-3 py-2 text-right tabular-nums font-bold">{m(r.totals.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {showPay && (
        <p className="text-sm text-ink-2">
          <strong>Vendor payments:</strong> {m(advances)} due as advances at booking, {m(allocated - advances)} outstanding until the event. Balance deadlines are in the Checklist.
        </p>
      )}
      <p className="text-sm text-ink-3">
        <strong className="text-validator">Listed</strong> lines use published prices (store or vendor, link and date checked); code recalculates them from the listing, so the model can&apos;t misquote them. Lines marked <strong>AI estimate</strong> are planning estimates. Neither is a formal quotation: use the Vendors tab to request quotes before you commit.
      </p>
    </div>
  );
}

/** Function-wise budget: planned spend per function vs the organiser's per-function budget. */
function FunctionBudget({ r }: { r: PlanResult }) {
  const m = (n: number) => fmtMoney(n, r.input.currency);
  const fns = r.input.functions;
  if (!fns.length) return null;
  const norm = (x: string) => x.toLowerCase().trim();
  const rows = fns.map((f) => {
    const spend = r.plan.budget.lines.filter((l) => norm(l.function) === norm(f.name)).reduce((t, l) => t + l.amount, 0);
    return { ...f, spend };
  });
  const shared = r.plan.budget.lines.filter((l) => !fns.some((f) => norm(f.name) === norm(l.function))).reduce((t, l) => t + l.amount, 0);
  return (
    <div>
      <h3 className="display mb-2 text-xl font-bold">By function</h3>
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-sm">
          <caption className="sr-only">Budget by function</caption>
          <thead className="bg-paper text-left text-ink-2">
            <tr>
              <th className="px-3 py-2">Function</th>
              <th className="px-3 py-2">When</th>
              <th className="px-3 py-2 text-right">Guests</th>
              <th className="px-3 py-2 text-right">Planned</th>
              <th className="px-3 py-2 text-right">Your budget</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((f) => {
              const over = f.budget !== undefined && f.budget > 0 && f.spend > f.budget + 0.5;
              return (
                <tr key={f.name} className="border-t border-line">
                  <td className="px-3 py-2 font-bold">{f.name}</td>
                  <td className="px-3 py-2 text-ink-2">
                    Day {f.day}, {dayDate(r, f.day)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{f.guests}</td>
                  <td className={`px-3 py-2 text-right tabular-nums font-bold ${over ? "text-critic" : ""}`}>
                    {m(f.spend)}
                    {over && <span className="block text-xs">over budget</span>}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-ink-2">{f.budget ? m(f.budget) : "not set"}</td>
                </tr>
              );
            })}
            <tr className="border-t border-line">
              <td className="px-3 py-2 font-bold" colSpan={3}>
                Shared across functions <span className="font-normal text-ink-3">(stay, travel, photography…)</span>
              </td>
              <td className="px-3 py-2 text-right tabular-nums font-bold">{m(shared)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
