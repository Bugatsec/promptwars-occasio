"use client";

import { useState } from "react";
import type { Hamper, PlanResult } from "@/lib/schemas";
import type { Product } from "@/lib/catalog/schema";
import { fmtMoney } from "@/lib/validators";
import { GIFT_BUDGET_TOLERANCE, MONEY_TOLERANCE } from "@/lib/config";
import { Metric } from "./shared";

type Picks = Record<string, { sourceId: string; qty: number }[]>; // hamper id → items (after the user's swaps)

export function HampersPanel({ r }: { r: PlanResult }) {
  const m = (n: number) => fmtMoney(n, r.input.currency);
  const hampers = r.plan.hampers ?? [];
  const products = r.sourcing?.products ?? [];
  const find = (id: string) => products.find((p) => p.id === id);
  const [picks, setPicks] = useState<Picks>(() => Object.fromEntries(hampers.map((h) => [h.id, h.items])));

  /** Unit cost: from listed prices when the hamper is sourced (recomputed live after swaps), else the plan's estimate. */
  const unitCost = (h: Hamper) => {
    const items = picks[h.id] ?? [];
    const known = items.filter((i) => find(i.sourceId));
    return known.length ? known.reduce((s, i) => s + find(i.sourceId)!.price * i.qty, 0) : h.unitCost;
  };
  const total = hampers.reduce((s, h) => s + h.quantity * unitCost(h), 0);
  const count = hampers.reduce((s, h) => s + h.quantity, 0);
  const giftLines = r.plan.budget.lines.filter((l) => /hamper|gift|favou?r|giveaway|souvenir|return/i.test(`${l.category} ${l.item}`)).reduce((s, l) => s + l.amount, 0);
  const covered = total <= giftLines * GIFT_BUDGET_TOLERANCE + MONEY_TOLERANCE;
  const edited = hampers.some((h) => JSON.stringify(picks[h.id]) !== JSON.stringify(h.items));

  const swap = (hamperId: string, index: number, newId: string) =>
    setPicks((prev) => ({ ...prev, [hamperId]: prev[hamperId].map((it, i) => (i === index ? { ...it, sourceId: newId } : it)) }));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
        <Metric label="Hampers" value={count.toLocaleString("en-IN")} sub={`${hampers.length} kind${hampers.length === 1 ? "" : "s"}`} />
        <Metric label="Total cost" value={m(total)} sub={hampers.some((h) => (picks[h.id] ?? []).length) ? "from listed prices" : "estimated"} />
        <Metric label="In the budget" value={covered ? "Covered" : "Short"} sub={`${m(giftLines)} set aside for gifts`} warn={!covered} />
      </div>
      {edited && (
        <p role="status" className="rounded-xl bg-workhorse-soft px-4 py-2 text-sm text-ink ring-1 ring-workhorse/30">
          You swapped items, so totals above are recalculated from listed prices. <button className="font-bold underline" onClick={() => setPicks(Object.fromEntries(hampers.map((h) => [h.id, h.items])))}>Undo my swaps</button>
        </p>
      )}
      <ul className="grid gap-3 lg:grid-cols-2">
        {hampers.map((h) => {
          const items = picks[h.id] ?? [];
          const unit = unitCost(h);
          return (
            <li key={h.id} className="rounded-2xl border border-line bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="display text-lg font-bold">{h.name}</p>
                  <p className="text-sm text-ink-2">For {h.recipients}</p>
                </div>
                {h.function && <span className="shrink-0 rounded bg-workhorse-soft px-1.5 py-0.5 text-xs font-bold text-workhorse">{h.function}</span>}
              </div>

              {items.length ? (
                <ul className="mt-3 divide-y divide-line rounded-xl ring-1 ring-line">
                  {items.map((it, idx) => {
                    const p = find(it.sourceId);
                    if (!p) return null;
                    const alternatives = products.filter((x) => (x.category === "hamper_food" || x.category === "hamper_gift") && x.id !== p.id && !items.some((o) => o.sourceId === x.id));
                    return (
                      <li key={idx} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                        <a href={p.url} target="_blank" rel="noreferrer noopener" className="min-w-0 flex-1 hover:underline">
                          <span className="font-bold">{p.brand}</span> {p.name}
                          <span className="block text-xs text-ink-3">
                            {p.pack ? `${p.pack} · ` : ""}
                            {p.store} · checked {p.checkedOn}
                          </span>
                        </a>
                        <span className="tabular-nums font-bold">
                          {it.qty > 1 ? `${it.qty} × ` : ""}
                          {m(p.price)}
                        </span>
                        {alternatives.length > 0 && (
                          <label className="block w-full min-w-0 text-xs">
                            <span className="sr-only">Swap {p.name} for</span>
                            <select className="w-full max-w-full truncate rounded-lg border border-line bg-paper px-2 py-1 text-xs" value="" onChange={(e) => e.target.value && swap(h.id, idx, e.target.value)}>
                              <option value="">Swap…</option>
                              {alternatives.slice(0, 15).map((a: Product) => (
                                <option key={a.id} value={a.id}>
                                  {a.brand} {a.name.slice(0, 32)} ({m(a.price)})
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {h.contents.map((c) => (
                    <li key={c} className="rounded-full bg-paper px-2.5 py-1 text-sm">
                      {c}
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-t border-line pt-3 text-sm">
                <span className="text-ink-2">
                  {h.quantity} × {m(unit)}
                  {items.length ? " per hamper (listed prices)" : " (estimate)"}
                </span>
                <span className="font-bold tabular-nums">{m(h.quantity * unit)}</span>
              </div>
              {h.handover && <p className="mt-1 text-sm text-ink-2">Handed over: {h.handover}</p>}
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-ink-3">Prices are published listing prices on the date shown, not bulk quotes: ask stores about bulk discounts. Code checks that the hampers&apos; total is covered by your gift budget lines.</p>
    </div>
  );
}
