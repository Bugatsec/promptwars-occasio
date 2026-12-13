import Link from "next/link";
import { Fireworks, Marquee, Reveal, SpotlightGroup, WordReveal } from "@/components/fx";
import { LogoAnimated } from "@/components/Logo";
import { IntroSplash } from "@/components/IntroSplash";
import { OccasionIcon } from "@/components/OccasionIcon";
import { PROFILES, type ProfileId } from "@/lib/profiles";

const OCCASIONS: { id: ProfileId; blurb: string }[] = [
  { id: "indian_wedding", blurb: "Mehendi to reception, across days" },
  { id: "personal", blurb: "Birthdays, anniversaries, showers" },
  { id: "educational", blurb: "Fests, workshops, hackathons" },
  { id: "corporate", blurb: "Offsites, launches, conferences" },
  { id: "religious_cultural", blurb: "Pujas, festivals, community events" },
  { id: "wedding", blurb: "Ceremony and reception, any tradition" },
];

const FAQ = [
  {
    q: "How is this different from asking a chatbot?",
    a: "A chatbot writes one draft and stops. Occasio splits the job across three planners. One of them only looks for mistakes, and code recalculates every total, timing and deadline. Problems go back to be fixed before you see the plan.",
  },
  {
    q: "Are the costs real quotes?",
    a: "No. They're planning estimates, each shown with how it was worked out (for example ₹180 a plate × 400 guests). Use them to set your budget split, then get quotes from vendors.",
  },
  {
    q: "What if my budget is too small?",
    a: "We still plan, scaled to what's realistic, and we tell you plainly. If a problem can't be solved within your numbers, the plan is marked 'Unresolved constraints' and the problem is named, never hidden.",
  },
  {
    q: "Will it assume our wedding customs?",
    a: "No. You describe your own traditions and choose your own functions. The suggestions are only a starting point, and anything you write takes priority.",
  },
  {
    q: "Do you store my event?",
    a: "No accounts, no database. Your plan stays in your browser; download or print it to keep it.",
  },
];

export default function Home() {
  return (
    <main>
      <IntroSplash />
      {/* HERO */}
      <section className="relative isolate overflow-hidden">
        <div aria-hidden className="night-grid absolute inset-0 -z-10" />
        <div aria-hidden className="absolute left-1/2 top-[-20%] -z-10 h-[38rem] w-[60rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(91,157,255,.3),transparent)]" />
        <Fireworks className="absolute inset-0 -z-10 h-full w-full opacity-90" />
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 pb-16 pt-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-28 lg:pt-24">
          <div>
            <Reveal y={10}>
              <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-line bg-white/80 px-3 py-1.5 text-sm text-ink-2">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-validator opacity-60 motion-reduce:hidden" />
                  <span className="relative inline-flex size-2 rounded-full bg-validator" />
                </span>
                New in 2.0: real prices, real products, real vendors
              </p>
            </Reveal>
            <h1 className="display text-[3.4rem] font-extrabold leading-[0.95] tracking-tight sm:text-7xl lg:text-[5.6rem]">
              <WordReveal text="Every occasion." className="block" />
              <WordReveal text="Every detail." className="text-glow block" delay={0.25} />
            </h1>
            <Reveal delay={0.5}>
              <p className="mt-7 max-w-xl text-lg text-ink-2 sm:text-xl">
                Tell Occasio what you&apos;re celebrating. Three AI planners build the schedule, the budget, the checklist and the hampers, argue over every detail, and hand you a plan that actually adds up.
              </p>
            </Reveal>
            <Reveal delay={0.65}>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link href="/plan" className="group relative rounded-full bg-ink px-7 py-3.5 text-lg font-bold text-paper shadow-[0_0_0_1px_rgba(255,255,255,.1),0_18px_40px_-12px_rgba(91,157,255,.65)] transition-transform hover:-translate-y-0.5">
                  Start planning, free
                  <span aria-hidden className="ml-2 inline-block transition-transform group-hover:translate-x-1">
                    ›
                  </span>
                </Link>
                <Link href="/plan?example=wedding" className="rounded-full border border-line bg-white/80 px-6 py-3.5 text-lg font-bold transition-colors hover:border-ink-3">
                  Plan a 3-day wedding
                </Link>
              </div>
              <p className="mt-5 text-sm text-ink-3">No sign-up. A checked plan in about a minute.</p>
            </Reveal>
          </div>

          <Reveal delay={0.35} y={40}>
            <PlanPreview />
          </Reveal>
        </div>

        {/* occasions marquee */}
        <div className="border-y border-line bg-white/70 py-4">
          <Marquee
            items={[
              "Indian weddings",
              "Mehendi & Sangeet",
              "College tech fests",
              "Birthday parties",
              "Corporate offsites",
              "Ganesh utsav",
              "Anniversaries",
              "Hackathons",
              "Baby showers",
              "Product launches",
              "Receptions",
              "Workshops",
            ].map((t) => (
              <span key={t} className="display flex items-center gap-3 px-3 text-lg font-bold text-ink-2">
                <span aria-hidden className="size-1.5 rounded-full bg-workhorse-bright" />
                {t}
              </span>
            ))}
          />
        </div>
      </section>

      {/* REAL PRICES (2.0) */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <Reveal className="grid gap-8 rounded-[2rem] bg-white p-8 ring-1 ring-line sm:p-12 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <p className="font-bold text-validator">New in Occasio 2.0</p>
            <h2 className="display mt-1 text-4xl font-extrabold leading-[1.02] sm:text-5xl">Real prices. Real products. Real vendors.</h2>
            <p className="mt-4 text-lg text-ink-2">
              Plans now use published prices instead of guesses: branded hamper items picked to fit your per-hamper budget, caterers, venues, decorators and photographers in your city, and supplies with links to buy them. Code recalculates every listed price, so the AI can choose items but never misquote them.
            </p>
            <Link href="/plan?example=wedding" className="mt-6 inline-block rounded-full bg-ink px-6 py-3 font-bold text-paper hover:-translate-y-0.5">
              See a wedding priced with real listings
            </Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {[
              ["Branded hampers", "Ferrero, Haldiram's, dry fruits and more, packed to your per-hamper budget. Swap any item and totals update instantly."],
              ["Vendors in your city", "Venues, caterers, decorators and photographers with their published prices and capacity."],
              ["Request a quote", "One click drafts a specific quote request with your date, guests and functions."],
              ["Honest labels", "Every price says where it's from and when it was checked. Anything else is marked as an AI estimate."],
            ].map(([t, d]) => (
              <li key={t} className="rounded-2xl bg-paper p-4 ring-1 ring-line">
                <p className="font-bold">{t}</p>
                <p className="mt-1 text-sm text-ink-2">{d}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      {/* DIFFERENT */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.4fr]">
          <Reveal className="lg:sticky lg:top-24 lg:self-start">
            <p className="font-bold text-critic">Why Occasio</p>
            <h2 className="display mt-1 text-4xl font-extrabold leading-[1.02] sm:text-5xl">AI planning is easy. Until it&apos;s an Indian wedding.</h2>
            <p className="mt-4 text-lg text-ink-2">
              Any chatbot can plan a birthday. A wedding with five functions, three days, 350 guests, 140 of them flying in, families with their own jobs and hampers for everyone breaks generic planners. That&apos;s exactly what Occasio is built for.
            </p>
            <Link href="/plan?example=wedding" className="mt-6 inline-block rounded-full bg-ink px-6 py-3 font-bold text-white hover:bg-mastermind">
              See it plan a 3-day wedding
            </Link>
          </Reveal>
          <Reveal delay={0.1} className="overflow-hidden rounded-3xl bg-white ring-1 ring-line">
            <div className="grid grid-cols-[1fr_1fr] border-b border-line bg-paper text-sm font-bold sm:grid-cols-[1.1fr_1fr_1fr]">
              <span className="hidden px-5 py-3 text-ink-3 sm:block">What it takes</span>
              <span className="px-5 py-3 text-ink-3">A generic AI planner</span>
              <span className="px-5 py-3 text-mastermind">Occasio</span>
            </div>
            <ul className="divide-y divide-line">
              {[
                ["Multiple functions", "One event, one timeline", "Every function on its own day and time, with changeover between them"],
                ["Different crowds", "One guest count for everything", "80 at Haldi, 350 at the reception: catering scales per function"],
                ["Money per function", "One budget total", "A function-wise split, each checked against its own budget by code"],
                ["Family roles", "\"Someone will handle it\"", "Tasks assigned to the relatives you name"],
                ["Out-of-town guests", "Forgotten", "Room blocks, rooming list, pickups and shuttles"],
                ["Hampers and giveaways", "\"Gifts\" as a vague line item", "Welcome hampers and return gifts: who, how many, what's inside, when handed over, and fully budgeted"],
                ["Vendor payments", "Ignored", "What's due as an advance and what's left to pay, vendor by vendor"],
                ["Your customs", "Assumes a template wedding", "Follows the traditions you describe, and never plans dowry"],
                ["Getting the maths right", "Trusts its own arithmetic", "Code recalculates every total, overlap and deadline"],
              ].map(([k, a, b]) => (
                <li key={k} className="grid grid-cols-[1fr_1fr] text-[15px] sm:grid-cols-[1.1fr_1fr_1fr]">
                  <span className="col-span-2 px-5 pt-4 font-bold sm:col-span-1 sm:py-4">{k}</span>
                  <span className="flex gap-2 px-5 py-3 text-ink-2 sm:py-4">
                    <span aria-hidden className="font-bold text-critic">✕</span>
                    <span>
                      <span className="sr-only">Generic planner: </span>
                      {a}
                    </span>
                  </span>
                  <span className="flex gap-2 px-5 py-3 sm:py-4">
                    <span aria-hidden className="font-bold text-validator">✓</span>
                    <span>
                      <span className="sr-only">Occasio: </span>
                      {b}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* OCCASIONS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="display text-3xl font-extrabold sm:text-4xl">Built for the way you celebrate</h2>
            <p className="mt-2 max-w-2xl text-lg text-ink-2">Each occasion has its own planning know-how. A wedding isn&apos;t a fest, and Occasio doesn&apos;t plan it like one.</p>
          </div>
          <Link href="/occasions" className="font-bold text-mastermind hover:underline">
            Explore occasions
          </Link>
        </div>
        <SpotlightGroup>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {OCCASIONS.map((o) => (
            <li key={o.id}>
              <Link href={`/plan?occasion=${o.id}`} className="spotlight group flex items-center gap-4 rounded-2xl border border-line bg-white p-5 transition-[transform,border-color,background-color,box-shadow] hover:-translate-y-0.5 hover:border-ink/30">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-mastermind-soft text-mastermind transition-colors group-hover:bg-mastermind group-hover:text-white">
                  <OccasionIcon id={o.id} size={26} />
                </span>
                <span className="flex-1">
                  <span className="display block text-lg font-bold">{PROFILES[o.id].label}</span>
                  <span className="block text-ink-2">{o.blurb}</span>
                </span>
                <span aria-hidden className="text-xl text-ink-3 transition-transform group-hover:translate-x-1">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
        </SpotlightGroup>
      </section>

      {/* HOW */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <h2 className="display text-3xl font-extrabold sm:text-4xl">Three planners. One checked plan.</h2>
        <SpotlightGroup className="mt-8 grid gap-4 lg:grid-cols-3">
          {[
            { c: "bg-mastermind", n: "Mastermind", t: "Breaks it down", d: "Turns your occasion into a short list of planning tasks and works out what has to happen first." },
            { c: "bg-workhorse-bright", n: "Workhorse", t: "Builds the plan", d: "Writes the schedule, splits the budget with a reserve, dates every checklist item and lists the risks." },
            { c: "bg-critic", n: "Devil's Advocate", t: "Finds the problems", d: "Looks for clashes, overspending and anything you'd forget, then sends the work back until it's fixed." },
          ].map((s, i) => (
            <Reveal key={s.n} delay={i * 0.12} className="spotlight rounded-3xl border border-line bg-white p-6">
              <span className={`display grid size-11 place-items-center rounded-full ${s.c} text-lg font-bold text-white`}>{s.n[0]}</span>
              <p className="mt-4 text-sm font-bold text-ink-3">{s.n}</p>
              <p className="display text-2xl font-bold">{s.t}</p>
              <p className="mt-2 text-ink-2">{s.d}</p>
            </Reveal>
          ))}
        </SpotlightGroup>
        <div className="mt-4 flex flex-col gap-3 rounded-3xl border border-dashed border-validator bg-validator-soft/60 p-6 sm:flex-row sm:items-center">
          <span className="display grid size-11 shrink-0 place-items-center rounded-full bg-validator text-lg font-bold text-white">✓</span>
          <p className="flex-1 text-ink">
            <strong>Then code checks every number.</strong> Totals, reserves, overlapping timings, deadlines and per-function budgets are recalculated by rules, not guessed by AI.
          </p>
          <Link href="/how-it-works" className="shrink-0 font-bold text-validator hover:underline">
            How it works
          </Link>
        </div>
      </section>

      {/* WHAT YOU GET */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <h2 className="display text-3xl font-extrabold sm:text-4xl">Everything you need to run the day</h2>
        <SpotlightGroup className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { t: "Budget", q: "Can I afford this?", d: "Itemised estimates with their reasoning, a contingency reserve, a function-wise split and vendor advances." },
            { t: "Schedule", q: "What happens when?", d: "A day-by-day timeline with real dates, setup and changeover time, and no clashes." },
            { t: "Checklist", q: "What do I prepare?", d: "Tasks with owners, priorities and due dates counted back from your event. Tick them off as you go." },
            { t: "Risks", q: "What could go wrong?", d: "Event-specific risks with a plan B, plus every assumption we made, out in the open." },
            { t: "Hampers", q: "Who gets what?", d: "Welcome hampers, return gifts and favours: recipients, quantities, contents and handover, all inside your budget." },
          ].map((f, i) => (
            <Reveal key={f.t} delay={i * 0.08} className="spotlight rounded-3xl bg-white p-6 ring-1 ring-line">
              <p className="display text-2xl font-bold">{f.t}</p>
              <p className="font-bold text-mastermind">{f.q}</p>
              <p className="mt-2 text-ink-2">{f.d}</p>
            </Reveal>
          ))}
        </SpotlightGroup>
      </section>

      {/* WEDDING SPOTLIGHT */}
      <section className="px-4 py-14 sm:px-6">
        <div className="theme-day relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-[linear-gradient(135deg,#231d52,#1a1738_55%,#2a1630)] p-8 text-white ring-1 ring-white/10 sm:p-12">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-critic/30 blur-3xl" />
          <div className="relative grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="font-bold text-workhorse-bright">Spotlight</p>
              <h2 className="display mt-1 text-4xl font-extrabold sm:text-5xl">Indian weddings, function by function</h2>
              <p className="mt-4 max-w-lg text-lg text-white/75">
                Five functions over three days, a different guest count for each, family members with their own jobs, out-of-town guests to house and move, and vendors who want advances. Occasio keeps all of it in one plan.
              </p>
              <Link href="/plan?example=wedding" className="mt-8 inline-block rounded-full bg-[#f4f2ff] px-6 py-3 font-bold text-[#1a1c29] hover:bg-[#f5bd4a]">
                Plan the example wedding
              </Link>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {[
                ["Function-wise budgets", "Mehendi, Sangeet, Pheras: each with its own spend, checked by code"],
                ["Multi-day timeline", "Real dates, changeover time, no venue double-booked"],
                ["Family responsibilities", "Tasks assigned to the people you name"],
                ["Stay and transport", "Room blocks, pickups and shuttles for outstation guests"],
                ["Hampers and giveaways", "Welcome hampers and return gifts, counted, filled and budgeted"],
                ["Vendor payments", "What's due at booking, what's left to pay"],
                ["Your traditions first", "We follow what you describe and never plan dowry"],
              ].map(([t, d]) => (
                <li key={t} className="rounded-2xl bg-white/[.06] p-4 ring-1 ring-white/10">
                  <p className="font-bold">{t}</p>
                  <p className="mt-1 text-sm text-white/65">{d}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* HONEST VERDICTS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div>
            <h2 className="display text-3xl font-extrabold sm:text-4xl">An honest verdict on every plan</h2>
            <p className="mt-3 text-lg text-ink-2">We don&apos;t tell you everything is fine when it isn&apos;t. Each plan ends with one of three outcomes, decided by what&apos;s actually left unresolved.</p>
          </div>
          <ul className="space-y-3">
            {[
              { i: "✓", t: "Validated", d: "Every check passed and the reviewer had nothing left to raise.", c: "border-validator text-validator bg-validator-soft" },
              { i: "≈", t: "Feasible with compromises", d: "No real problems left; small trade-offs are listed so you can decide.", c: "border-workhorse-bright text-workhorse bg-workhorse-soft" },
              { i: "!", t: "Unresolved constraints", d: "Something couldn't be solved within your numbers, and we name it.", c: "border-critic text-critic bg-critic-soft" },
            ].map((v) => (
              <li key={v.t} className={`flex items-start gap-4 rounded-2xl border-2 p-4 ${v.c}`}>
                <span className="display text-2xl font-extrabold" aria-hidden>
                  {v.i}
                </span>
                <span>
                  <span className="display block text-lg font-bold">{v.t}</span>
                  <span className="block text-ink">{v.d}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <h2 className="display text-center text-3xl font-extrabold sm:text-4xl">Questions</h2>
        <div className="mt-8 divide-y divide-line rounded-3xl border border-line bg-white">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-6 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">
                {f.q}
                <span aria-hidden className="text-xl text-ink-3 transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2 text-ink-2">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-6 pt-8 sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-5 rounded-[2rem] bg-white p-10 text-center ring-1 ring-line">
          <LogoAnimated width={320} />
          <h2 className="display text-3xl font-extrabold sm:text-4xl">Your next occasion, planned properly</h2>
          <Link href="/plan" className="rounded-full bg-ink px-7 py-3.5 text-lg font-bold text-white hover:bg-mastermind">
            Start planning
          </Link>
        </div>
      </section>
    </main>
  );
}

/** Illustrative product preview (static, labelled as an example). */
function PlanPreview() {
  return (
    <div className="relative mb-10 sm:mb-20" aria-label="Example of an Occasio plan">
      <div className="rounded-3xl border border-line bg-white p-5 shadow-[0_0_0_1px_rgba(255,255,255,.04),0_40px_100px_-30px_rgba(91,157,255,.45)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-ink-3">Example plan</span>
          <span className="stamp display rounded-lg border-[3px] border-workhorse-bright px-2.5 py-0.5 text-sm font-extrabold text-workhorse">≈ Feasible with compromises</span>
        </div>
        <p className="display mt-3 text-2xl font-bold">Riya &amp; Kabir&apos;s wedding</p>
        <p className="text-sm text-ink-2">3 days · 350 guests · Jaipur</p>
        <div className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-line bg-line text-sm">
          {[
            ["Planned", "₹23.4L"],
            ["Reserve", "₹2L"],
            ["Fixed", "4 issues"],
          ].map(([k, v]) => (
            <div key={k} className="bg-white px-3 py-2">
              <p className="text-ink-3">{k}</p>
              <p className="display text-lg font-bold">{v}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex h-2.5 overflow-hidden rounded-full" aria-hidden>
          <span className="bg-mastermind" style={{ width: "50%" }} />
          <span className="bg-workhorse-bright" style={{ width: "24%" }} />
          <span className="bg-validator" style={{ width: "10%" }} />
          <span className="bg-critic" style={{ width: "8%" }} />
          <span className="bg-line" style={{ width: "8%" }} />
        </div>
        <ol className="mt-4 space-y-2 text-sm">
          {[
            ["Day 1", "16:00", "Mehendi", "Lawn"],
            ["Day 2", "19:00", "Sangeet", "Banquet hall"],
            ["Day 3", "07:30", "Pheras", "Mandap"],
          ].map(([d, t, f, v]) => (
            <li key={f} className="flex items-center gap-3 rounded-xl bg-paper px-3 py-2">
              <span className="w-12 font-bold text-ink-3">{d}</span>
              <span className="w-12 tabular-nums font-bold">{t}</span>
              <span className="rounded bg-workhorse-soft px-1.5 py-0.5 text-xs font-bold text-workhorse">{f}</span>
              <span className="text-ink-2">{v}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="absolute -bottom-20 right-2 hidden max-w-[17rem] -rotate-2 rounded-2xl border border-line bg-white p-3 text-sm shadow-[0_20px_40px_-24px_rgba(26,28,41,.5)] sm:block">
        <p className="font-bold text-critic">Devil&apos;s Advocate</p>
        <p className="text-ink-2">Sangeet ends at 23:00 but pheras start at 07:30. Move setup to the night before.</p>
        <p className="mt-1 font-bold text-validator">✓ Fixed in round 2</p>
      </div>
    </div>
  );
}
