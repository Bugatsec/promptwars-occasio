"use client";

import { CURRENCIES } from "@/lib/schemas";
import type { FormValues } from "@/lib/planForm";
import { CURRENCY_SYMBOL, Stepper, Toggle, formatMoney, inputClass, labelClass } from "./fields";
import type { StepProps } from "./types";
import { SUPPORTED_CITIES } from "@/lib/catalog/schema";
import { cityFromLocation } from "@/lib/catalog/cities";

export function StepEssentials(props: StepProps) {
  const { id, values, set, err, aria, headingRef, today } = props;
  const guestsN = Number(values.guests);
  const budgetN = Number(values.budget);
  const sym = CURRENCY_SYMBOL[values.currency] ?? "";
  const budgetPresets = values.category.includes("wedding") ? [500000, 1000000, 2500000, 5000000] : [10000, 50000, 150000, 500000];
  return (
          <div className="rise-in space-y-7">
            <div>
              <h2 ref={headingRef} tabIndex={-1} className="display text-3xl font-extrabold outline-none">
                The essentials
              </h2>
              <p className="mt-1 text-ink-2">When, how many people, and how much you can spend.</p>
            </div>

            <div className="grid gap-5 sm:grid-cols-[1fr_auto]">
              <div>
                <label htmlFor={`${id}-date`} className={labelClass}>
                  {Number(values.durationDays) > 1 ? "First day" : "Date"}
                </label>
                <input id={`${id}-date`} type="date" min={today} className={inputClass} value={values.eventDate} onChange={(e) => set("eventDate", e.target.value)} {...aria("eventDate")} />
                {err("eventDate")}
              </div>
              <div>
                <span className={labelClass} id={`${id}-days-l`}>
                  How many days?
                </span>
                <Stepper labelledBy={`${id}-days-l`} value={Number(values.durationDays) || 1} min={1} max={7} onChange={(n) => set("durationDays", String(n))} />
                {err("durationDays")}
              </div>
            </div>

            <div>
              <label htmlFor={`${id}-guests`} className={labelClass}>
                Guests
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input id={`${id}-guests`} type="number" inputMode="numeric" min={1} className={`${inputClass} max-w-[10rem]`} placeholder="150" value={values.guests} onChange={(e) => set("guests", e.target.value)} {...aria("guests")} />
                {[25, 50, 100, 250, 500].map((n) => (
                  <button key={n} type="button" onClick={() => set("guests", String(n))} className={`rounded-full border px-3.5 py-2 text-sm font-bold transition-colors ${guestsN === n ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}>
                    {n}
                  </button>
                ))}
              </div>
              {err("guests")}
            </div>

            <div>
              <label htmlFor={`${id}-budget`} className={labelClass}>
                Total budget
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex max-w-xs flex-1 items-stretch overflow-hidden rounded-xl border border-line bg-white focus-within:border-ink">
                  <select aria-label="Currency" className="border-r border-line bg-paper px-3 text-[15px] font-bold" value={values.currency} onChange={(e) => set("currency", e.target.value as FormValues["currency"])}>
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {CURRENCY_SYMBOL[c]} {c}
                      </option>
                    ))}
                  </select>
                  <input id={`${id}-budget`} type="number" inputMode="decimal" min={1} className="w-full px-4 py-3 text-[17px] outline-none" placeholder="50000" value={values.budget} onChange={(e) => set("budget", e.target.value)} {...aria("budget")} />
                </div>
                {budgetPresets.map((n) => (
                  <button key={n} type="button" onClick={() => set("budget", String(n))} className={`rounded-full border px-3.5 py-2 text-sm font-bold transition-colors ${budgetN === n ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}>
                    {sym}
                    {n >= 100000 && values.currency === "INR" ? `${n / 100000}L` : n >= 1000 ? `${n / 1000}k` : n}
                  </button>
                ))}
              </div>
              {err("budget")}
              <p className="mt-2 text-sm text-ink-2" aria-live="polite">
                {guestsN > 0 && budgetN > 0 ? (
                  <>
                    That&apos;s about <strong className="text-ink">{formatMoney(budgetN / guestsN, values.currency)} per guest</strong>
                    {budgetN / guestsN < 100 && values.currency === "INR" ? ". Tight, but we'll plan around it and tell you what's realistic." : "."}
                  </>
                ) : (
                  "We'll work out the per-guest budget as you type."
                )}
              </p>
            </div>

            <div>
              <label htmlFor={`${id}-loc`} className={labelClass}>
                City <span className="font-normal text-ink-3">(for real vendor prices)</span>
              </label>
              <input id={`${id}-loc`} className={inputClass} placeholder="e.g. Jaipur, or a venue and city" value={values.location} maxLength={120} onChange={(e) => set("location", e.target.value)} aria-describedby={`${id}-loc-hint`} />
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Cities with real vendor prices">
                {SUPPORTED_CITIES.map((c) => {
                  const on = cityFromLocation(values.location) === c;
                  return (
                    <button key={c} type="button" aria-pressed={on} onClick={() => set("location", c)} className={`rounded-full border px-3 py-1.5 text-sm font-bold transition-colors ${on ? "border-validator bg-validator text-paper" : "border-line hover:border-ink"}`}>
                      {c}
                    </button>
                  );
                })}
              </div>
              <p id={`${id}-loc-hint`} className="mt-1.5 text-sm text-ink-3">
                {values.location && !cityFromLocation(values.location)
                  ? "We don't have vendor listings for this city yet: vendor costs will be AI estimates (products still use real prices)."
                  : "Real, published vendor prices are available for these cities. Any other city works too, with estimates."}
              </p>
              <div className="mt-3">
                <Toggle
                  label="Also search the web for live vendor prices"
                  hint="Adds about 10 seconds. A vendor is kept only if code finds its name, price and city on the page. Cities outside our catalog are searched automatically when the server has live search switched on."
                  checked={values.liveLookup}
                  onChange={(b) => set("liveLookup", b)}
                />
              </div>
            </div>

            <details className="group rounded-2xl border border-line">
              <summary className="cursor-pointer list-none px-4 py-3 font-bold">
                <span className="mr-2 inline-block transition-transform group-open:rotate-90" aria-hidden>
                  ›
                </span>
                Hours <span className="font-normal text-ink-3">(optional)</span>
              </summary>
              <div className="grid gap-4 px-4 pb-4 sm:grid-cols-3">
                <div>
                  <label htmlFor={`${id}-st`} className="mb-1 block text-sm font-bold">
                    Guests arrive
                  </label>
                  <input id={`${id}-st`} type="time" className={inputClass} value={values.startTime} onChange={(e) => set("startTime", e.target.value)} />
                </div>
                <div>
                  <label htmlFor={`${id}-et`} className="mb-1 block text-sm font-bold">
                    Ends
                  </label>
                  <input id={`${id}-et`} type="time" className={inputClass} value={values.endTime} onChange={(e) => set("endTime", e.target.value)} {...aria("endTime")} />
                </div>
              </div>
              <div className="px-4">{err("endTime")}</div>
            </details>
          </div>
  );
}
