"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "./Logo";
import { useMode } from "@/lib/useMode";

const NAV = [
  { href: "/occasions", label: "Occasions" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/team", label: "Built by" },
];

export function SiteHeader() {
  const path = usePathname();
  const [mode, setMode] = useMode();
  const [open, setOpen] = useState(false);
  return (
    <header className="no-print sticky top-0 z-30 border-b border-line/80 bg-white/95">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <Link href="/" className="rounded-lg">
          <span className="flex items-center gap-2">
            <Logo size={36} />
            <span className="sr-only">Occasio home, version</span>
            <span className="rounded-full bg-workhorse-bright px-2 py-0.5 text-xs font-extrabold text-[#1a1c29]">2.0</span>
          </span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={path === n.href ? "page" : undefined}
              className={`rounded-lg px-3 py-2 text-[15px] font-bold transition-colors ${path === n.href ? "text-ink" : "text-ink-2 hover:text-ink"}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div role="radiogroup" aria-label="View mode" className="hidden rounded-full border border-line bg-paper p-0.5 text-sm font-bold sm:flex">
            {(["user", "judge"] as const).map((m) => (
              <button
                key={m}
                role="radio"
                aria-checked={mode === m}
                onClick={() => setMode(m)}
                title={m === "judge" ? "Show the agents, code checks and revisions behind each plan" : "Plan an event as a regular user"}
                className={`rounded-full px-3 py-1.5 transition-colors ${mode === m ? (m === "judge" ? "bg-mastermind text-white" : "bg-ink text-white") : "text-ink-2 hover:text-ink"}`}
              >
                {m === "user" ? "User" : "Judge"}
              </button>
            ))}
          </div>
          {path !== "/plan" && (
            <Link href="/plan" className="rounded-full bg-ink px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-mastermind">
              Start planning
            </Link>
          )}
          <button className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-paper md:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
              <path d={open ? "M5 5l10 10M15 5L5 15" : "M3 6h14M3 10h14M3 14h14"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-line bg-white px-4 py-3 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="rounded-lg px-2 py-2 font-bold text-ink">
                {n.label}
              </Link>
            ))}
            <div className="mt-2 flex items-center gap-2 text-sm">
              <span className="text-ink-2">View:</span>
              {(["user", "judge"] as const).map((m) => (
                <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m} className={`rounded-full border px-3 py-1 font-bold ${mode === m ? "border-ink bg-ink text-white" : "border-line"}`}>
                  {m === "user" ? "User" : "Judge"}
                </button>
              ))}
            </div>
          </nav>
        </div>
      )}
      {mode === "judge" && (
        <div className="border-t border-mastermind/20 bg-mastermind-soft">
          <p className="mx-auto max-w-7xl px-4 py-1.5 text-sm text-mastermind sm:px-6">
            <strong>Judge view is on.</strong> Plans show the live agent transcript, code checks, issue ledger and revision history.
          </p>
        </div>
      )}
    </header>
  );
}
