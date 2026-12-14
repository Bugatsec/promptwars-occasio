<div align="center">

<img src="docs/media/logo.gif" alt="Occasio animated logo" width="560" />

### Every occasion. Every detail.

**An AI event planner that doesn't just generate a plan. It challenges, corrects and validates its own work.**

[![Live demo](https://img.shields.io/badge/Live_demo-occasio.run.app-1D4ED8?style=for-the-badge&logo=googlecloud&logoColor=white)](https://occasio-709825331477.asia-south1.run.app)
[![Judge view](https://img.shields.io/badge/Judge_view-see_the_agents-FFB400?style=for-the-badge)](https://occasio-709825331477.asia-south1.run.app/plan?view=judge&example=wedding)

![Next.js](https://img.shields.io/badge/Next.js_15-000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_4-06B6D4?logo=tailwindcss&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-8E75B2?logo=googlegemini&logoColor=white)
![Cloud Run](https://img.shields.io/badge/Cloud_Run-4285F4?logo=googlecloud&logoColor=white)
![Zod](https://img.shields.io/badge/Zod_4-3E67B1?logo=zod&logoColor=white)
![Vitest](https://img.shields.io/badge/tests-116_passing-6E9F18?logo=vitest&logoColor=white)
![Motion](https://img.shields.io/badge/Motion-FFF312?logo=framer&logoColor=black)

</div>

<p align="center">
  <img src="docs/media/home-hero.png" alt="Occasio home page" width="900" />
</p>

---

## Contents

1. [About Occasio](#1-about-occasio)
2. [Problem statement](#2-problem-statement)
3. [Our solution](#3-our-solution)
4. [Key features](#4-key-features)
5. [Meet the Agent Trio](#5-meet-the-agent-trio)
   - Mastermind
   - Workhorse
   - Devil's Advocate
6. [Event Intelligence Profiles](#6-event-intelligence-profiles)
   - Event categories
   - Cultural adaptation
   - Indian wedding specialisation
7. [Product showcase](#7-product-showcase)
8. [User journey](#8-user-journey)
9. [System architecture](#9-system-architecture)
10. [How it works: under the hood](#10-how-it-works--under-the-hood)
    - Agent orchestration
    - Agent communication
    - Feedback & self-correction loop
11. [Validation & reliability](#11-validation--reliability)
12. [API reference](#12-api-reference)
13. [Technology stack](#13-technology-stack)
14. [Project directory structure](#14-project-directory-structure)
15. [Prompt engineering strategy](#15-prompt-engineering-strategy)
16. [Development prompts](#16-development-prompts)
17. [AI skills & tools used](#17-ai-skills--tools-used)
18. [Testing & quality assurance](#18-testing--quality-assurance)
19. [Security & privacy](#19-security--privacy)
20. [Installation & local setup](#20-installation--local-setup)
21. [Deployment](#21-deployment)
22. [Assumptions & current limitations](#22-assumptions--current-limitations)
23. [Future roadmap](#23-future-roadmap)
24. [Developer](#24-developer)
25. [Acknowledgements & hackathon attribution](#25-acknowledgements--hackathon-attribution)
26. [License](#26-license)

---

## 1. About Occasio

**Vertical: AI event planning** for celebrations, education, corporate and cultural events, with a deep specialisation in **Indian weddings**.

Occasio is a web app where you describe an occasion (what, when, how many guests, how much money) and three AI agents plan it **as a team**. **Mastermind** breaks the job down, **Workhorse** builds the plan, and **Devil's Advocate** hunts for problems and sends work back. Underneath them, a deterministic validation engine recalculates every number, timing and deadline. You get a timed multi-day schedule, a budget that actually adds up, a dated checklist, a risk plan, hampers and giveaways, and an honest verdict on whether the plan holds together.

## 2. Problem statement

> *The Agent Trio — AI Event Planner.* Organising an event means deciding the schedule, splitting a limited budget and tracking many small tasks. Doing it by hand takes time, and problems like overspending, clashing timings or forgotten items show up too late. A single AI can draft a plan quickly, but it may not catch its own mistakes. Build an AI Event Planner where the user enters the **event type, date, budget and number of guests**, and three agents (**Mastermind**, **Workhorse**, **Devil's Advocate**) work as a team to create a **schedule, budget split and checklist** that is practical, checked and ready to use.

**What we noticed:** generic AI planners also fail a second way. They plan every occasion the same. *AI planning is easy until it's an Indian wedding*: five functions over three days, a different guest count at each, family members with their own jobs, 140 guests flying in, hampers for everyone, and vendors who want advances.

## 3. Our solution

**Approach:** split the work into roles that check each other, and never let a language model have the last word on facts.

| Principle | What it means in Occasio |
|---|---|
| **Specialised agents** | Three agents with separate system prompts, separate JSON schemas and separate jobs. The reviewer never writes the plan it reviews. |
| **Code verifies, AI judges** | Arithmetic, overlaps, dates and coverage are checked by **33 deterministic rule codes**. Practicality and cultural completeness are left to the AI reviewer and labelled as AI judgements. |
| **A real, bounded correction loop** | Issues go into a ledger. Workhorse revises **only the flagged tasks plus everything that depends on them**, then the **whole plan is re-validated**. At most 2 rounds and at most 7 model calls. |
| **An honest verdict** | *Validated*, *Feasible with compromises* or *Unresolved constraints*, computed in code from what's still open. If something can't be fixed, you're told, by name. |
| **Context-aware planning** | **Event Intelligence Profiles** inject category knowledge into all three agents and switch on category-specific validators. |
| **Transparent by design** | A **User view** for organisers, and a **Judge view** that replays every real backend event: tasks, findings, critiques and revisions. |

## 4. Key features

- 🧠 **Three-agent planning** with live streaming of every real orchestration step
- ✅ **Deterministic validation engine**: budget limits, contingency, duplicates, schedule clashes, venue double-booking, deadlines, per-function budgets, vendor advances, hamper budgeting, prohibited items
- 🔁 **Dependency-aware self-correction**: revisions propagate through Mastermind's task graph
- 💍 **Indian wedding specialisation**: multi-day functions, per-function guests and budgets, family roles, stay and transport, ritual prep, vendor advances
- 🎁 **Hampers & giveaways**: recipients, quantities, contents, unit costs and handover, with code checking they're inside the budget
- 🧭 **Guided 4-step planner** with one-click examples (a 3-day wedding and a college fest)
- 📊 **Dashboard**: Budget (donut + function-wise split + advances/balances), Schedule (real dates), Checklist (tickable), Risks, Hampers, Audit
- 🧑‍⚖️ **User and Judge views**: experience it as an organiser, then replay the backend
- 💾 **My plans**: saved in your browser, with no account and no server storage
- 📤 **Export**: copy as Markdown, download `.md`, print
- 😄 **Error screens with a sense of humour**, with the real reason always shown underneath

### New in Occasio 2.0: real prices, real products, real vendors

- 🏷️ **Curated real-price catalog** (`data/catalog/`): **101 vendors** (venues, caterers, decorators, photographers) across Mumbai, Delhi NCR, Bengaluru, Pune, Jaipur, Hyderabad and Raipur, plus **38 branded products** (Ferrero, Cadbury, Lindt, Haldiram's, Bikano, Happilo, Nutraj, Iris, Ugaoo, Chuk, Classmate…). Each entry has its published price, a source link and a "checked on" date.
- 🔎 **Sourcing step** (code, no extra model call): picks the city's vendors (venues too small for your guest count are left out), the products your occasion needs, and builds a **starter hamper** to your per-hamper budget.
- 🧮 **Truth from data**: agents may *cite* a listing, but code **recomputes** every cited amount (price × quantity) and every sourced hamper's unit cost. A model can't misquote a listed price, and every correction is shown in the feed.
- ✅ **New code checks**: unknown listing id, price below a vendor's published minimum, venue capacity, hamper items over unit cost.
- 🏷️ **Budget badges**: each line is either **Listed** (store/vendor, link, date) or **AI estimate**, with a "₹X of ₹Y backed by real listings" summary.
- 🎁 **Branded hampers you can edit**: real items with links; **swap** any item and totals recompute instantly in the browser.
- 📇 **Vendors tab**: a shortlist per category with price range, capacity and source, plus a **Request a quote** message (copy or email draft).
- 📅 **Calendar export (.ics)** of the schedule and checklist deadlines.
- 🌐 **Live vendor lookup (optional)**: Tavily web search + an open-weight **scout** model (`gpt-oss-20b` on Groq) read current listings for any city. Code keeps a vendor only if it has a **specific name** (not a page heading like "Best 40 Banquet Halls in…"), its **price is written next to its name** on the linked page, and the page mentions the city; venue capacity counts only when it's on the page and fits your guests. The link always comes from the search result, never from a model. Live vendors get a "Live" badge.
- 🛟 **Backup model**: if Gemini fails with a rate limit or outage mid-plan, that step reruns on open-weight `gpt-oss-120b` on Groq, and the feed says so. Gemini remains the primary planner for all three agents.

> **Honesty note:** listing prices are what each public page showed on the date given. They are **not quotations**: Occasio drafts the quote request for you to send. Cities outside the catalog fall back to clearly labelled AI estimates. Check links with `node scripts/verify-catalog.mjs`.

## 5. Meet the Agent Trio

| | Agent | Job | Output (Zod schema) |
|---|---|---|---|
| 🔵 | **Mastermind** | Turns the occasion into 5–9 dependency-ordered tasks using the selected profile. Restates the hard constraints. | `TaskPlan { eventSummary, keyRequirements[], tasks[{id, title, category, deliverables, dependsOn, constraints}] }` |
| 🟡 | **Workhorse** | Executes every task into a structured plan, with every item tagged by task and function. On revision, rewrites only the affected tasks and sees the items it must not duplicate. | `EventPlan { schedule[], budget{lines[], contingency}, checklist[], risks[], hampers[], assumptions[] }` |
| 🔴 | **Devil's Advocate** | Independent auditor. Gets the code findings as facts it can't dispute, checks what code can't (guest suitability, completeness, realism, risks), and must converge: in later rounds it verifies fixes rather than moving the goalposts. | `CriticReview { summary, issues[{taskId, severity, area, description, evidence, suggestedFix}], compromises[] }` |
| 🟢 | **Code checks** *(not an agent)* | Deterministic rules. The same input always gets the same answer. | `ValidationFinding[]` |

## 6. Event Intelligence Profiles

A **lightweight registry** ([`lib/profiles.ts`](lib/profiles.ts)) holds plain data per category: planning requirements, contextual knowledge, checklist requirements, risk considerations, guardrails, which optional inputs to show, and which extra validators to enable. Adding a category means adding one object, with no agent code changes.

| Profile | Extra inputs | Extra checks |
|---|---|---|
| **Indian wedding** (flagship) | traditions, functions (day · guests · budget), out-of-town guests, transport, family roles, vendor payments, hampers | function day & budget, venue double-booking, vendor advances, hampers, prohibited items |
| Wedding (other) | traditions, functions, stay, vendor payments, hampers | functions, advances, hampers, prohibited items |
| Personal celebration | hampers | hampers |
| Religious / cultural | traditions, functions, hampers | functions, hampers |
| Corporate | vendor payments, hampers | advances, hampers |
| Educational | — | core rules |
| Custom | functions | functions |

**Cultural adaptation, done respectfully:** function names are *suggestions only*. You rename, remove or add your own, and anything you write in "Your traditions" takes priority. Guardrails forbid assuming customs from religion, region or community, and forbid gender-stereotyped role assignment. **Dowry** is never planned: it's excluded by the prompts *and* flagged as a critical violation by code (the Dowry Prohibition Act, 1961).

<p align="center"><img src="docs/media/home-why-occasio.png" alt="AI planning is easy until it's an Indian wedding" width="900" /></p>

## 7. Product showcase

<p align="center"><img src="docs/media/demo.gif" alt="Demo: planning a 3-day Indian wedding end to end" width="900" /><br/><sub>Real capture of the live app: wedding example → review → the agents work → results → Judge view.</sub></p>

| Guided planner | Live progress (User view) |
|---|---|
| ![Step 1](docs/media/planner-step1.png) | ![Progress](docs/media/planner-progress.png) |
| **Wedding details: functions, stay, hampers** | **Review before planning** |
| ![Details](docs/media/planner-details.png) | ![Review](docs/media/planner-review.png) |
| **Verdict + overview** | **Budget: donut, function-wise split, advances** |
| ![Results](docs/media/results-overview.png) | ![Budget](docs/media/results-budget.png) |
| **Multi-day schedule with real dates** | **Hampers & giveaways** |
| ![Schedule](docs/media/results-schedule.png) | ![Hampers](docs/media/results-hampers.png) |
| **Judge view: audit trail** | **Judge view: agent transcript** |
| ![Audit](docs/media/judge-audit.png) | ![Transcript](docs/media/judge-transcript.png) |
| **Occasions** | **Built by** |
| ![Occasions](docs/media/occasions.png) | ![Team](docs/media/team.png) |

## 8. User journey

```mermaid
flowchart LR
  A(["Land on Occasio"]) --> B{"Try an example?"}
  B -- "yes" --> R
  B -- "no" --> S1["Step 1: pick the occasion and describe it"]
  S1 --> S2["Step 2: date, days, guests, budget"]
  S2 --> S3["Step 3: functions, traditions, stay, hampers"]
  S3 --> R["Step 4: review"]
  R --> P[["Plan my event"]]
  P --> L["Live progress from real backend events"]
  L --> V{"Verdict"}
  V --> D["Dashboard: budget, schedule, checklist, risks, hampers"]
  D --> E["Export, print, saved to My plans"]
  D -. "curious?" .-> J["Judge view: audit trail and agent transcript"]
```

## 9. System architecture

```mermaid
flowchart LR
  subgraph BR["Browser"]
    UI["Next.js app: planner wizard, dashboard, Judge view"]
    LS[("localStorage: My plans")]
  end
  subgraph CR["Google Cloud Run (asia-south1)"]
    API["POST /api/plan route handler"]
    VAL0["Input validation: Zod, cross-field rules, rate limit, size cap"]
    ORC["Orchestrator: state machine and issue ledger"]
    PRO[("Event Intelligence Profiles")]
    LLM["LLM layer: JSON schema, retries, fallback, repair"]
    DV["Deterministic validators: 33 rule codes"]
  end
  G[("Google Gemini: 3.5 Flash-Lite, fallback 3.1 Flash-Lite")]
  UI -- "JSON" --> API
  API -- "NDJSON stream" --> UI
  UI <--> LS
  API --> VAL0 --> ORC
  PRO --> ORC
  ORC <--> LLM
  LLM <--> G
  ORC <--> DV
```

## 10. How it works — under the hood

### Agent orchestration
1. **Validate input:** Zod schema bounds plus cross-field rules (date ≥ today in IST, function days within the event, function budgets ≤ total, …).
2. **Load the profile:** explicit category, or a best-effort guess from the event type.
3. **Mastermind** produces the task graph. Code validates ids, dependencies and cycles, then re-plans once or prunes bad edges.
4. **Workhorse** produces the full plan.
5. **Loop (at most 2 revisions):** code checks → Devil's Advocate → issue ledger → if critical/major issues remain, compute `affected = flagged ∪ transitive dependents` → Workhorse revises only those tasks → `mergeRevision` keeps everything else → re-validate the **entire** plan.
6. **Verdict in code:** open critical/major issues mean *Unresolved*; minor notes or trade-offs mean *Feasible with compromises*; otherwise *Validated*.

### Agent communication
Agents never chat freely. They exchange **typed artifacts** inside fenced blocks: `<event_profile>`, `<user_data>`, `<task_plan>`, `<plan>`, `<code_findings>`, `<issues>`, `<tasks_to_revise>`, `<kept_items>`, `<locked_totals>`. User input and earlier agent outputs are always treated as **data, not instructions**.

### Feedback & self-correction loop

```mermaid
sequenceDiagram
  autonumber
  participant U as User
  participant API as API route
  participant M as Mastermind
  participant W as Workhorse
  participant C as Code checks
  participant D as Devil's Advocate
  U->>API: Event details and profile inputs
  API->>M: Event profile and user data
  M-->>API: Task plan with dependencies
  API->>W: Tasks, profile and user data
  W-->>API: Full event plan
  loop Up to 2 correction rounds
    API->>C: Run 33 rule codes
    C-->>API: Findings (facts)
    API->>D: Plan, findings, previous issues
    D-->>API: Issues and compromises
    alt Critical or major issues open
      API->>W: Revise flagged and dependent tasks only
      W-->>API: Revision merged, ids renumbered
    else Nothing blocking
      API-->>U: Stop early
    end
  end
  API-->>U: Result and verdict computed in code, streamed live
```

**Resilience:** retry with backoff, then model fallback; a 90 s per-call timeout; a 200 s overall budget; one **repair** attempt for malformed JSON (the model sees its own output plus the exact Zod errors). Any failure ends with an error event and a retry button, never a half-checked plan.

## 11. Validation & reliability

| Area | Rules (code-verified) |
|---|---|
| Budget | total ≤ budget · contingency ≥ 5% · finite, non-negative amounts · no duplicate lines · zero-cost lines flagged |
| Schedule | end > start · inside event days and hours (setup window allowed) · no overlapping whole-audience items · **no venue used by two functions at once** |
| Checklist | due between today and the event (wrap-up tasks may come after) · valid dates |
| Coverage | every Mastermind task produced output · no unknown task references · required sections present |
| Profiles | each function on its declared day · within its own budget · vendor advance between 0 and the cost · requested hampers exist, meet the count and are **covered by gift budget lines** · **no dowry items** |
| Heuristics | per-guest spend and food floors: flagged as warnings and never blocking, because they can't prove a problem |

**Real runs (prompts v1.0 → v2.2)** are saved as raw event streams in [`docs/runs/`](docs/runs/). Every prompt change is traced to the run that motivated it ([PROMPTS.md](PROMPTS.md), [BUILD_LOG.md](BUILD_LOG.md)).

## 12. API reference

### `POST /api/plan` → `application/x-ndjson`

```mermaid
flowchart TD
  R["POST /api/plan"] --> S{"Body under 8 KB?"}
  S -- "no" --> E413["413: too large"]
  S -- "yes" --> J{"Valid JSON?"}
  J -- "no" --> E400a["400: body must be JSON"]
  J -- "yes" --> Z{"Zod and cross-field checks"}
  Z -- "fail" --> E400["400: field errors"]
  Z -- "ok" --> RL{"Rate limit: 6 per 10 min per IP"}
  RL -- "exceeded" --> E429["429 with retry-after"]
  RL -- "ok" --> CC{"Fewer than 4 concurrent plans?"}
  CC -- "busy" --> E503["503: busy"]
  CC -- "ok" --> ST["200: NDJSON stream"]
  ST --> EV["stage, tasks, findings, review, revision, log events"]
  EV --> DONE(["result or error event"])
```

<details>
<summary><b>Request body</b> (only the first four fields are required)</summary>

```json
{
  "eventType": "Wedding (Punjabi groom, Gujarati bride)",
  "eventDate": "2027-02-12",
  "budget": 2500000,
  "guests": 350,
  "currency": "INR",
  "location": "Jaipur",
  "durationDays": 3,
  "startTime": "10:00",
  "endTime": "23:00",
  "category": "indian_wedding",
  "traditions": "Gujarati pheras on day 3 morning; vegetarian only",
  "functions": [{ "name": "Mehendi", "day": 1, "guests": 120, "budget": 250000 }],
  "outstationGuests": 140,
  "needsTransport": true,
  "familyRoles": "Bride's uncle: transport",
  "trackVendorPayments": true,
  "wantsHampers": true,
  "hamperCount": 350,
  "hamperNotes": "Welcome hampers at check-in; return gifts at the reception",
  "preferences": ""
}
```
</details>

<details>
<summary><b>Streamed events</b></summary>

```ts
type OrchestrationEvent =
  | { type: "stage"; stage: "plan"|"execute"|"check"|"review"|"revise"|"final"; agent; message; round? }
  | { type: "tasks"; tasks: Task[]; summary }
  | { type: "findings"; round; findings: ValidationFinding[] }
  | { type: "review"; round; issues: CriticIssue[]; summary }
  | { type: "revision"; round; tasks: string[]; changes: string[] }
  | { type: "log"; agent; message; level? }
  | { type: "result"; result: PlanResult }   // plan, verdict, issue ledger, rounds, totals, model calls
  | { type: "error"; message; retryable }
```
</details>

## 13. Technology stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 15** (App Router, standalone output) · **React 19** · **TypeScript** | One codebase for UI and API; streaming route handlers |
| Styling & motion | **Tailwind CSS 4** · **Motion** · Canvas 2D | Token-based theming (night/day), scroll reveals, a hand-written fireworks canvas |
| AI | **Google Gemini** via `@google/genai` | JSON-schema constrained output; Flash-Lite is fast enough for a 7-call loop |
| Validation | **Zod 4** | One schema for the API, LLM output and the Gemini response schema |
| Charts | **Recharts** | Budget donut (lazy-loaded) |
| Testing & lint | **Vitest** · Testing Library · **ESLint** · axe-core | 116 tests (mocked LLM for the agent loop), 90.6% backend line coverage, automated WCAG audit |
| Hosting | **Docker** → **Google Cloud Run** (`asia-south1`) | Scales to zero; capped at 2 instances |
| Tooling | **sharp** · headless **Chromium** (DevTools Protocol) | Pre-resized images; real screenshots and the demo GIF in this README |

## 14. Project directory structure

```text
.
├── app/
│   ├── (site)/                 # marketing site (night theme): home, occasions, how-it-works, team
│   ├── (app)/plan/             # the planner web app (sidebar shell, wizard, dashboard)
│   ├── api/plan/route.ts       # POST /api/plan: validation, rate limit, NDJSON stream
│   ├── not-found.tsx · error.tsx  # humorous error screens
│   └── layout.tsx · globals.css
├── components/                 # PlanWizard (+ wizard/ steps), Results (+ results/ panels), AgentFeed, AppShell, Footer, Cursor, fx (motion), …
├── middleware.ts               # per-request nonce Content-Security-Policy
├── lib/
│   ├── orchestrator.ts         # the pipeline as named steps + pure verdict function
│   ├── issueLedger.ts · planMerge.ts · config.ts   # issue tracking · plan merging · every tunable number
│   ├── llm.ts                  # Gemini client, retries, fallback, schema conversion, repair
│   ├── prompts/                # mastermind.ts · workhorse.ts · critic.ts (versioned)
│   ├── validators/             # budget · schedule · checklist · structure · graph · profile (category rules)
│   ├── profiles.ts             # Event Intelligence Profiles registry
│   ├── schemas.ts              # Zod schemas + shared types
│   └── planForm.ts · savedPlans.ts · useMode.ts · exportMarkdown.ts
├── tests/                      # validators · orchestrator · profiles · API route (+ streamed) · components · storage
├── docs/runs/                  # raw NDJSON event streams from real runs
├── docs/media/                 # screenshots + demo GIF (captured from the live app)
├── public/brand · public/team  # logo kit (web assets) · team photos
├── scripts/                    # a11y audit, screenshot capture, scenarios, PROMPTS.md generator, image resize
├── Dockerfile                  # multi-stage, non-root, standalone
└── PROMPTS.md · BUILD_LOG.md · ARCHITECTURE.md · TEST_CASES.md · UX_DESIGN.md · SKILLS.md · SPEC.md
```

## 15. Prompt engineering strategy

Every runtime prompt follows the same nine-section contract: **Role · Objective · Input context · Responsibilities · Constraints · Allowed actions · Output schema · Evaluation criteria · Failure handling.**

- **Untrusted data is fenced.** `<user_data>` and previous agent outputs are declared data (there's a prompt-injection containment test).
- **Code findings are facts.** The critic receives `<code_findings>` and is told not to dispute or duplicate them.
- **Convergence rule.** From round 2 the critic verifies earlier fixes and raises new issues only if they're critical or were caused by the revision.
- **No duplication.** Revisions receive `<kept_items>` and `<locked_totals>`.
- **Evidence-driven iteration.** v1.0 → v2.2, with every change traced to a real failure:

| Version | Change | Triggered by (real run) |
|---|---|---|
| 1.1 | Guest hours vs. venue availability defined; the budget task is covered by the budget section | Workhorse invented a ₹0 line; the critic invented a venue-access rule |
| 1.2 | Critic convergence; revise prompt forbids duplicating kept tasks' items | A workshop revision duplicated a speaker fee; the critic kept moving the goalposts |
| 2.0 | Event Intelligence Profiles injected into all three agents | Occasio's context-aware pivot |
| 2.1 | Hampers & giveaways workstream | New feature |
| 2.2 | `<kept_items>` list passed to revisions | A wedding revision duplicated accommodation |

📄 The full prompts, word for word (generated from the source): **[PROMPTS.md](PROMPTS.md)**

## 16. Development prompts

These are the prompts the team used to build Occasio with Claude Code. They're condensed and lightly edited for readability; the full chronology is in [BUILD_LOG.md](BUILD_LOG.md).

<details open>
<summary><b>1 · Kickoff: read the brief, plan the day</b></summary>

> Here's the problem statement, our timeline and the judging rubric. Suggest a plan that wins on output quality and creativity without over-building.
</details>

<details>
<summary><b>2 · The engineering mission (a structured spec, co-written with ChatGPT)</b></summary>

> You're the lead engineer; I'm the product owner. Build *"an AI event planner that doesn't just generate a plan — it challenges, corrects and validates its own work."*
> - Three agents with **independent prompts and structured schemas**; Mastermind's task list must be **dynamic**, not a static template.
> - A **deterministic validation engine** (budget arithmetic, schedule conflicts, deadlines, schema compliance) as typed, tested functions. Distinguish objective checks from AI judgement.
> - A **real, bounded correction loop** (≤ 2 rounds) with three honest outcomes. *Never mark an invalid plan as approved; never fabricate agent activity.*
> - A dashboard, not a chatbot: live agent activity, plus Schedule, Budget, Checklist, Risks and Audit.
> - Spec-driven, test-driven and skill-assisted. Keep secrets server-side. Document real prompts, skills and test results honestly.
> - Behavioural UX: cognitive load, progressive disclosure, calibrated trust, accessibility, **no dark patterns**.
>
> Plan first, then build in small, verifiable milestones.
</details>

<details>
<summary><b>3 · Ship on Google Cloud</b></summary>

> The organisers confirmed Cloud Run is allowed and earns bonus points. Deploy there.
</details>

<details>
<summary><b>4 · Make it Occasio: context-aware, culturally adaptive planning</b></summary>

> Different occasions, cultures and traditions need fundamentally different planning. An Indian wedding can mean multiple days of functions, family responsibilities, ritual preparation, guest stay and transport, gifts and return gifts, function-wise budgets and vendor advances.
> - Add lightweight **Event Intelligence Profiles** and inject them into all three agents; keep it a modular extension, not a rewrite.
> - Dynamic inputs per category; multi-day schedules; function-wise budgets.
> - **Don't assume all Indian weddings follow the same customs. Avoid stereotyping. Never normalise dowry.**
> - Two demos: a conventional event and a complex multi-day Indian wedding.
</details>

<details>
<summary><b>5 · Two ways to experience it</b></summary>

> Add a User view and a Judge view: judges should first experience the product like a normal user, then see the backend process.
</details>

<details>
<summary><b>6 · A real product, and hampers</b></summary>

> Make it a proper product website and web application, not a hackathon page. Redesign the form. Show how we're different (AI planning is easy until it's an Indian wedding). Add **hampers and giveaways**: Indian weddings need them too.
</details>

<details>
<summary><b>7 · Craft</b></summary>

> Make the UI genuinely impressive and fast, with motion that means something. Use our logo and animation, a custom cursor, a painted footer, a "Built by" page and funny error screens. Keep it smooth.
</details>

## 17. AI skills & tools used

| Skill / tool | How it was used |
|---|---|
| **Claude Code** (Claude Opus 5.5) | Developer: implementation, tests, debugging, deployment, docs |
| **ChatGPT** | Planner: product strategy and the structured engineering brief |
| **Muse** | Tester |
| **Clueso** | Logo and logo animation |
| [`anthropics/skills` · frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) | **Invoked.** Design plan before code: subject-grounded palette, distinctive type, one bold element, reduced motion, self-critique with screenshots |
| [`obra/superpowers` · test-driven-development](https://github.com/obra/superpowers) | Guidance **read and applied**: tests for validators and the loop; every real-run bug got a regression test |
| [`obra/superpowers` · systematic-debugging](https://github.com/obra/superpowers) | Guidance **read and applied**: root-caused the Gemini "too many states" failure at the provider boundary |
| [`vercel-labs/agent-skills` · react-best-practices](https://github.com/vercel-labs/agent-skills) | Guidance **read and applied**: server-only secrets, lazy-loaded heavy components (first load 252 kB → 146 kB) |
| Claude Code built-in browser | UI testing on desktop and mobile; found and fixed overflow and hydration bugs |
| gcloud · GitHub CLI | Cloud Run deployment · repository |

Details and honest notes: [SKILLS.md](SKILLS.md).

## 18. Testing & quality assurance

- **74 automated tests** (Vitest), all passing: validators (21) · profiles & hampers (16) · orchestrator with a scripted mock LLM (12) · API route rejections (6) · **streamed API route end to end with a mocked model** (2) · rate limiting & client IP (3) · planner form & error messages (5) · **component tests** for the wizard and dashboard, including keyboard tab navigation (6) · export & saved plans (3).
- **Coverage** (`npm run test:coverage`): **90.6% of lines** in the backend logic (`lib/`, API route); the agent loop 91.6%, the API route 100%.
- **ESLint** (Next.js + TypeScript rules) passes with zero warnings; strict TypeScript throughout.
- The orchestrator tests cover: a normal plan validated in 3 calls · budget overflow → revision of the flagged task plus its dependents → validated · schedule conflict · **persistent problems → stops after 2 rounds and reports *Unresolved*** · AI issue fixed and marked resolved · malformed JSON → one repair → success · malformed twice → retryable error with **no fake plan** · API failure · cyclic task graph re-planned · prompt-injection containment · `<kept_items>` passed to revisions.
- **Real end-to-end runs** against Gemini (fest, birthday, workshop, ₹5,000 for 200 guests, 3-day wedding with and without hampers), stored as raw streams in `docs/runs/`.
- **Browser testing** on desktop, ~1000 px and 375 px mobile: fixed horizontal overflow, an SSR hydration mismatch, and a stale-chunk dev issue.

```bash
npm test               # 116 tests
npm run test:coverage  # coverage report
npm run lint           # ESLint, zero warnings
npm run typecheck
```

Full expected-vs-actual results: [TEST_CASES.md](TEST_CASES.md).

## 19. Security & privacy

- **Secrets:** the Gemini key is server-only (verified absent from the client bundle); `.env*` is gitignored; `.env.example` is provided.
- **Input:** Zod bounds on every field, cross-field rules, an 8 KB body cap.
- **Abuse and cost controls:** per-IP rate limit (using the proxy-appended client IP, so a forged `X-Forwarded-For` can't dodge it), a concurrency cap, at most 7 model calls per plan, a 200 s time budget, Cloud Run capped at 2 instances.
- **Untrusted AI output:** every response is Zod-validated and rendered as React text only (no `dangerouslySetInnerHTML`); user text is fenced as data in prompts.
- **Headers and runtime:** a per-request **nonce-based Content-Security-Policy** (no inline scripts allowed), HSTS, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, no `X-Powered-By`; the container runs as a non-root user.
- **Privacy:** no accounts, no database. Plans live in your browser's localStorage.
- **Dependencies:** `npm audit` reports **0 vulnerabilities** (Next's internal PostCSS is pinned to the patched release via `overrides`).

### Accessibility

- The planner uses native form inputs, labels and buttons, and results are in labelled tabs (Budget, Schedule, Checklist, Risks, Audit).
- Body text uses Atkinson Hyperlegible, a font designed for low-vision readers.
- Fireworks, the intro splash and the custom cursor are decorative only — the plan, budget and checklist work without them.
- **Automated audit** (`node scripts/a11y-audit.mjs <url>`): axe-core WCAG 2.1 A/AA on every page with **0 violations**, plus a keyboard-only walkthrough confirming every focus stop is visibly focused.
- A **"Motion: off" switch** (footer and app sidebar) stops fireworks, the intro and animations, in addition to honouring the OS reduced-motion setting. The custom cursor is a companion ring; the system cursor always stays visible, and the ring turns off for high-contrast and forced-colour users.
- All text and colour pairs meet WCAG AA contrast (lowest 4.89:1).
- Not yet tested with a screen reader.

## 20. Installation & local setup

```bash
git clone https://github.com/cracking-bytes/promptwars-occasio
cd promptwars-occasio
npm install
cp .env.example .env.local     # add GEMINI_API_KEY from https://aistudio.google.com/apikey
npm run dev                    # http://localhost:3000
```

Optional: `GEMINI_MODEL` / `GEMINI_FALLBACK_MODEL` (defaults `gemini-3.5-flash-lite` / `gemini-3.1-flash-lite`).

## 21. Deployment

Live on **Google Cloud Run** (Mumbai, `asia-south1`) from a multi-stage Dockerfile (Next.js standalone output, non-root user):

```bash
gcloud run deploy occasio --source . --region asia-south1 --allow-unauthenticated \
  --timeout 300 --max-instances 2 --set-env-vars GEMINI_API_KEY=...
```

🔗 **https://occasio-709825331477.asia-south1.run.app**

## 22. Assumptions & current limitations

**Assumptions made**
- Start and end times are *guest* hours; the venue is assumed available 2 h before for setup and 1 h after for teardown, unless you say otherwise.
- Costs are **planning estimates** (each shows its basis) unless a line is badged **Listed**, which means a published listing price; neither is a vendor quote. INR is the default currency; "today" is computed in IST.
- A healthy plan keeps a **contingency of at least 5%**; per-guest spend floors are warning signs, not proof.
- A budget-allocation task is fulfilled by the budget section as a whole; a risk task by the risk register.
- Function names are suggestions; your written traditions override profile defaults.

**Limitations**
- AI judgements vary between runs, so the same input can end with a different verdict. Code checks are deterministic.
- The rate limiter is in memory per instance (a cost guard, not a security boundary).
- Plans are stored only in this browser.
- Profiles other than Indian wedding are intentionally lightweight.
- Groq's free tier allows 8,000 tokens per minute per model: the backup comfortably covers Mastermind and Devil's Advocate steps (waiting up to 35 s once if asked), but a full Workhorse plan is usually too large, so it is declined up front and Gemini's error is reported.
- Live lookup is deliberately strict, so it often keeps only 2–4 vendors per city; a price next to a name is strong evidence, not proof that it is current. The price *type* (per plate vs. package) is the scout's reading.
- Live lookup depends on free tiers (Tavily, Groq) and adds a model call; when keys are missing or quotas run out, Occasio falls back to the catalog. A price that appears on a page is not proof that it is current.
- The catalog is a hand-checked snapshot (14 Dec 2026), not a live feed: prices change, listings disappear, and coverage is 7 cities. Live search grounding needs a paid Gemini tier and is designed for, not built.

## 23. Future roadmap

- What-if panel: change guests or budget and re-run code checks instantly, with no new AI call
- Share a plan with family members, with per-person checklists
- Regenerate a single section without re-planning everything
- More regional wedding profiles, written with community input
- WhatsApp reminders for checklist deadlines
- Hindi UI

## 24. Developer

<table>
<tr>
<td><img src="public/team/bhavika.webp" width="96" alt="Bhavika Nagdeo" /></td>
<td>

**Bhavika Nagdeo**, founder, product and design

[![Portfolio](https://img.shields.io/badge/Portfolio-bhavika--nagdeo.vercel.app-000?logo=vercel)](https://bhavika-nagdeo.vercel.app/)
[![GitHub](https://img.shields.io/badge/GitHub-cracking--bytes-181717?logo=github)](https://github.com/cracking-bytes)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-bhavikanagdeo-0A66C2?logo=linkedin)](https://in.linkedin.com/in/bhavikanagdeo)
[![Instagram](https://img.shields.io/badge/Instagram-@cracking.bytes-E4405F?logo=instagram&logoColor=white)](https://www.instagram.com/cracking.bytes/)

</td>
</tr>
</table>

**The team:** Bhavika Nagdeo (founder) · **Claude** (developer) · **ChatGPT** (planner) · **Muse** (tester). Meet them on the [Built by](https://occasio-709825331477.asia-south1.run.app/team) page.

## 25. Acknowledgements & hackathon attribution

Built for **PromptWars × Syntax Squad** (Hack2skill), 9 December 2026.

- **Claude** (Anthropic), developer · **ChatGPT** (OpenAI), planner · **Muse**, tester · **Clueso**, logo and logo animation
- **Skills:** anthropics/skills (frontend-design) · obra/superpowers (test-driven-development, systematic-debugging) · vercel-labs/agent-skills (react-best-practices)
- **Open source:** Next.js · React · Tailwind CSS · Motion · Zod · Recharts · `@google/genai` · Vitest · sharp
- **Fonts:** Bricolage Grotesque & Atkinson Hyperlegible (Google Fonts, SIL OFL)
- **Infrastructure:** Google Gemini API · Google Cloud Run · GitHub
- **README assets:** badges by [shields.io](https://shields.io) · diagrams in [Mermaid](https://mermaid.js.org) · screenshots and demo GIF captured from the live app with headless Chromium
- Team photos and footer artwork supplied by the team

## 26. License

No open-source license has been chosen yet; all rights reserved by the author. Please ask before reusing the code or assets.
