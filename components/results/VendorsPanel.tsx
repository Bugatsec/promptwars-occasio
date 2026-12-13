"use client";

import { useState } from "react";
import type { PlanResult } from "@/lib/schemas";
import { PRICE_TYPE_LABEL, type Vendor, VENDOR_CATEGORIES, SUPPORTED_CITIES } from "@/lib/catalog/schema";
import { fmtMoney } from "@/lib/validators";
import { buildQuoteRequest } from "@/lib/quoteRequest";

const TITLE: Record<Vendor["category"], string> = { venue: "Venues", caterer: "Caterers", decorator: "Decorators", photographer: "Photographers" };

export function VendorsPanel({ r }: { r: PlanResult }) {
  const m = (n: number) => fmtMoney(n, r.input.currency);
  const vendors = r.sourcing?.vendors ?? [];
  const cited = new Set(r.plan.budget.lines.map((l) => l.sourceId).filter(Boolean));
  const [copied, setCopied] = useState("");

  const city = r.sourcing?.city ?? r.sourcing?.live?.city;
  const liveCount = vendors.filter((v) => v.live).length;
  if (!r.sourcing || vendors.length === 0) {
    return (
      <p className="rounded-xl bg-paper px-4 py-3 text-ink-2 ring-1 ring-line">
        We don&apos;t have published vendor listings for {r.input.location ? `“${r.input.location}”` : "this location"} yet, so vendor costs in this plan are AI estimates. Real vendor prices are available for {SUPPORTED_CITIES.join(", ")}.
      </p>
    );
  }

  const copy = async (v: Vendor) => {
    const { subject, body } = buildQuoteRequest(v, r.input);
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
      setCopied(v.id);
    } catch {
      setCopied("");
    }
    setTimeout(() => setCopied(""), 2500);
  };

  return (
    <div className="space-y-6">
      <p className="text-ink-2">
        Shortlisted from published listings in <strong className="text-ink">{city}</strong>, cheapest first; venues that can&apos;t fit {r.input.guests} guests are left out. Prices are what each listing shows, not a quote: send a quote request to confirm for your dates.
        {liveCount > 0 && ` ${liveCount} came from a live web search during this plan: code kept them only because their name, price and city appear on the linked page.`}
      </p>
      {VENDOR_CATEGORIES.map((cat) => {
        const list = vendors.filter((v) => v.category === cat);
        if (!list.length) return null;
        return (
          <section key={cat} aria-labelledby={`vendors-${cat}`}>
            <h3 id={`vendors-${cat}`} className="display mb-2 text-xl font-bold">
              {TITLE[cat]}
            </h3>
            <ul className="grid gap-3 md:grid-cols-2">
              {list.map((v) => {
                const { subject, body } = buildQuoteRequest(v, r.input);
                return (
                  <li key={v.id} className="rounded-2xl border border-line bg-white p-4">
                    <div className="flex items-start justify-between gap-2">
                      <a href={v.url} target="_blank" rel="noreferrer noopener" className="display text-lg font-bold hover:underline">
                        {v.name}
                      </a>
                      {v.live && <span className="shrink-0 rounded-full bg-workhorse-soft px-2 py-0.5 text-xs font-bold text-workhorse">Live web result</span>}
                      {cited.has(v.id) && <span className="shrink-0 rounded-full bg-validator-soft px-2 py-0.5 text-xs font-bold text-validator">In your plan</span>}
                    </div>
                    <p className="mt-1 text-[15px]">
                      <span className="font-bold tabular-nums">
                        {PRICE_TYPE_LABEL[v.priceType]} {m(v.priceMin)}
                        {v.priceMax ? `–${m(v.priceMax)}` : ""}
                      </span>
                      {v.capacity ? <span className="text-ink-2"> · up to {v.capacity} guests</span> : null}
                    </p>
                    {v.notes && <p className="text-sm text-ink-2">{v.notes}</p>}
                    <p className="mt-1 text-xs text-ink-3">
                      Source: {v.source} · {v.live ? "found" : "checked"} {v.checkedOn}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button onClick={() => copy(v)} className="rounded-full bg-ink px-3 py-1.5 text-sm font-bold text-paper hover:opacity-90">
                        {copied === v.id ? "Quote request copied" : "Request a quote"}
                      </button>
                      <a href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`} className="rounded-full px-3 py-1.5 text-sm font-bold ring-1 ring-line hover:bg-paper">
                        Draft email
                      </a>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
