# BUILD LOG

A record of how this project was actually built during the event on 9 Dec 2026 (IST). It covers the development prompts I gave the AI coding agent and the engineering decisions that followed. Times are approximate.

- **Tools:** Claude Code (desktop app) as the coding agent, with ChatGPT for product strategy.
- **Builder:** solo.

---

## Development prompts (my prompts to the coding agent)

### Prompt 1: kickoff (≈09:15)
> "hey bro, i am in a vibecoding hackathon right now, i am sharing the ps, time we have, and the evaluation criteria, suggest a plan" (+ screenshot of the problem statement, schedule and judging rubric)

The agent's response was a time-boxed plan. Its main idea was to make Devil's Advocate run **code checks in addition to an LLM review**, and to show the fix loop visibly in the UI.

### Prompt 2: the project mission (≈09:25)
I pasted a long, structured brief, written with ChatGPT, that serves as the development spec. Its section headings were:
1. Hackathon constraints (deadlines, public repo under 10 MB with one branch, no secrets)
2. Judging criteria and the tie-break rule
3. Product vision: *"An AI event planner that doesn't just generate a plan — it challenges, corrects and validates its own work."*
4. Mandatory inputs (type, date, budget, guests) plus optional context and a prefilled example
5. Multi-agent architecture: Mastermind, Workhorse and Devil's Advocate, with separate prompts and structured schemas
6. Deterministic validation engine: budget arithmetic, limits, non-negative values, schedule times, conflicts, checklist deadlines, guest constraints, schema compliance, with tests
7. Correction/orchestration engine: a bounded loop of at most 2 rounds, three final outcomes, and *never falsely mark an invalid plan as approved; never fabricate agent activity*
8. UX: an event dashboard rather than a chatbot, a live agent activity panel, and five output sections (Schedule, Budget, Checklist, Risks, Audit)
9. Stack: Next.js, TypeScript, Tailwind, Gemini, Zod, Recharts, Vitest
10. Skill-assisted development, with honest attribution
11. Persistent docs: CLAUDE.md, SPEC, ARCHITECTURE, TASKS, PROMPTS, BUILD_LOG, SKILLS, TEST_CASES, README
12. Prompt engineering requirements: role, input, responsibilities, constraints, allowed actions, schema, evaluation criteria, failure handling, and treating user data as untrusted
13. Test scenarios: fest, birthday, workshop, tight budget, invalid input, overflow, conflict, malformed output, API failure, max rounds, dependent revision
14. Security requirements
15. README contents
16. Priorities (P0/P1/P2)
17. Execution order
18. Behavioural UX: cognitive load, Hick's/Jakob's/Fitts's laws, progressive disclosure, calibrated trust, no dark patterns, and a UX_DESIGN.md

The instruction was to go into plan mode first, then build in auto mode.

### Prompt 3: deployment platform (≈10:10)
I forwarded an organiser message: Cloud Run is allowed and gives roughly 5 bonus points. I chose Cloud Run, using the gcloud CLI installed locally.

---

## Engineering decisions & iterations (what actually happened)

| Time | Decision / event | Why |
|---|---|---|
| 09:30 | Plan approved: Next.js 15 + one streaming NDJSON endpoint, explicit state machine, no DB/auth/agent framework | Fewest moving parts that still show real orchestration |
| 09:35 | Scaffolded manually instead of `create-next-app` | The folder name `Main` has a capital letter, which npm rejects; manual setup was also faster |
| 09:36 | Pinned TypeScript 5 (npm installed TS 7) | Next.js type-checking relies on the TS 5 JS API |
| 09:38 | **TDD on validators first**: 19 tests passing before any LLM code | Correctness of the "checked plan" claim rests on these functions |
| 09:42 | LLM layer split into a raw `complete()` provider and a generic `generateStructured()` (Zod parse + one repair retry) | Makes repair and failure paths testable with a mock provider |
| 09:45 | Orchestrator with 12 mocked-LLM tests (overflow → revise → validated, conflict, max rounds → unresolved, malformed → repair, API failure, cyclic task graph, dependent-task propagation, prompt-injection containment) | Proves the loop's behaviour without spending API quota |
| 10:00 | Gemini model probe: `gemini-2.5-flash` is no longer available to new keys; `gemini-3.8-flash` / `3.5-flash` took ~50 s per tiny call on this free tier; `gemini-3.5-flash-lite` took ~0.8–2.8 s | Chose `gemini-3.5-flash-lite` as primary with `gemini-3.1-flash-lite` as fallback. A 7-call pipeline has to finish in under a minute |
| 10:02 | **Bug:** Gemini rejected the Workhorse schema ("too many states for serving") | Bounds (`maxItems`, `minimum`, patterns) blow up constrained decoding. These are now stripped from the schema sent to Gemini, while Zod still enforces all of them after parsing |
| 10:03 | First real run (birthday, prompts v1.0): 7 calls, 23 s, ended **Unresolved**. Two root causes found: (a) Workhorse invented a ₹0 line to "cover" the Budget-allocation task; (b) Devil's Advocate invented a "venue opens at start time" rule and kept flagging setup | → prompts v1.1: guest hours vs. venue availability defined explicitly in both prompts; the budget task is covered by the budget section (validator updated + test) |
| 10:06 | 4 parallel real scenarios (v1.1): workshop revision **duplicated** a speaker-fee line and went over budget; critic raised brand-new issues in the final round (moving goalposts); ₹25/guest heuristic blocked a plan that could never be fixed by replanning | → v1.2: new `BUDGET_DUPLICATE_LINE` rule (+ test); revise prompt forbids re-adding items of non-revised tasks; critic must converge (round ≥2: verify fixes, new issues only if critical or introduced by the revision); input-level heuristics are non-blocking (they mark a compromise) |
| 10:08 | Re-run (v1.2): all 4 scenarios end **Feasible with compromises**, with real issues fixed along the way (registration desk added, contingency raised to ≥5%, power plan for laptops, supervision for kids) | See TEST_CASES.md |
| 10:08 | Issue-ledger bug: a code issue whose number changed (₹13 → ₹12/guest) was counted as resolved + new | Singleton rules are now matched by rule id across rounds |
| 10:12 | Deployment target switched to Google Cloud Run (organiser bonus). Added `output: "standalone"` + multi-stage Dockerfile | |
| 10:18 | First Cloud Run deploy failed: the default build service account lacked permissions | With the owner's approval, granted `roles/run.builder` to the default compute service account (Google's documented fix) |
| 10:20 | Browser test found horizontal overflow at ~1000 px (tab strip and legend widening a grid track) | Explicit `minmax(0,1fr)` tracks |
| 10:21 | The verdict banner now lists unresolved issues by name, not just a count | Calibrated trust: show unresolved problems prominently |

## Incidents
- The API key was briefly pasted into `.env.example`, a tracked template file. The agent moved it to the git-ignored `.env.local` and restored the template **before the first commit**. The key never entered git history.

## Later in the day (summary)
| Time | Decision / event |
|---|---|
| 10:25 | Product renamed **Occasio**; Event Intelligence Profiles added (Indian wedding flagship) with category validators: functions, venue double-booking, vendor advances, dowry (prohibited). Prompts v2.0 |
| 10:30 | Public repo created; Occasio deployed to Cloud Run |
| 10:45 | User and Judge views; the judge replays the real backend events of the same run |
| 11:20 | Product website (Home, Occasions, How it works) and a guided 4-step planner replaced the sidebar form |
| 11:35 | Hampers & giveaways workstream (schema, prompts v2.1, `HAMPERS_*` rules, Hampers tab). Web-app shell with saved plans |
| 11:45 | Real wedding run showed revisions duplicating kept items → `<kept_items>` passed to revisions (prompts v2.2) |
| 12:00 | Night-theme redesign with Motion, a canvas fireworks hero, marquee, scroll reveals, spotlight cards |
| 12:30 | Official logo kit (by Clueso) integrated; custom lock-on cursor; perf fixes (no per-frame layout reads, no blur over the canvas) |
| 12:50 | Painted footer, Built by page, humorous error screens; Dockerfile fixed to ship `public/` assets |
| 13:20 | Planner app moved to the night theme; README with real screenshots and a demo GIF captured from the live app |

## Occasio 2.0 (14 Dec 2026)
| Decision / event | Why |
|---|---|
| Live Gemini Google Search grounding tried first: instant 429 on the free key | Chose a **curated real-price catalog** instead (owner's choice), covering hampers, vendors by city and supplies |
| Catalog researched entry by entry; a vendor is recorded only when its own listing page names it and states a price | No fabricated vendors, prices or links. Ambiguous "one listing shows…" figures were skipped |
| `scripts/verify-catalog.mjs` found 3 dead product pages (404) | Removed rather than kept |
| Sourcing runs in code before the Workhorse; a `<catalog>` block goes into the prompts (v3.0) | Real options with zero extra model calls |
| Code recomputes every cited amount and hamper unit cost after each draft and revision | First real Jaipur run: "₹56,000 → ₹21,000 (140 × ₹150 listed at BigBasket)" was corrected and logged |
| Browser test: the hamper swap dropdown overflowed narrow cards | Made it full width inside the card |
| Live lookup added: Tavily search → one scout call on an open-weight Groq model → code verification (name, price and city must be on the cited page; URL taken from the search result) | Live prices without letting a model invent vendors, prices or links |
| Groq backup for Gemini: used only on retryable failures (rate limit, outage), logged in the feed and recorded in the result's model field | Keeps demos alive on the free Gemini tier without hiding which model did the work |
| Real keys added. Tavily `include_raw_content: "text"` returned no page text → switched to `true` + advanced search | Code needs the page text to verify prices |
| Groq retired Llama 3.3 70B on this account; chose open-weight `gpt-oss-120b` (backup) and `gpt-oss-20b` (scout) | Best structured-JSON models available on the free tier |
| Groq free tier = 8,000 tokens/min per model: the first scout request (~6.8k tokens) hit it | Scout now sees only price-bearing excerpts of ≤12 pages; backup declines requests estimated over 7,000 tokens and honours Groq's retry-after once (≤35 s) |
| First real Indore run kept "Venue Hotel", "Banquet Hall", a caterer "for 30,000 guests" | New code rules: specific-name check, price must be within ~300 chars of the name, capacity only for venues and only if written by the name, venues smaller than the guest count dropped |
| Live Lucknow run on Cloud Run kept "Best 40 Banquet Halls in Butler Colony" | Heading-pattern rule ("Best/Top/N … in X", "under ₹…"); re-run kept only real profiles (Vinayak Banquet & Party Hall, Dastarkhwan Caterers, Buffet and Bows) |
| Real backup run (Gemini failures simulated for Mastermind and Critic): 4 steps completed on `gpt-oss-120b`, each switch logged | Workhorse stayed on Gemini; result model field records "+ backup (4 steps)" |

