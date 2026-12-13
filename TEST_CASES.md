# TEST CASES — expected vs. actual

Every result below comes from an actual run on 9 Dec 2026. Raw event streams from the real runs are in [`docs/runs/`](docs/runs/).

## 1. Automated tests (`npm test`, Vitest, mocked LLM): **116 / 116 passing** (incl. Occasio 2.0 catalog, hamper builder, catalog rules, .ics)

Also: `tests/route-stream.test.ts` (2: full NDJSON stream with stages in order ending in a computed verdict; mid-run model failure ends in a retryable error with no plan) · `tests/components.test.tsx` (6: wizard validation with aria-invalid, example to Review to submit, occasion radios; dashboard User vs Judge tabs, arrow-key tab navigation, verdict status) · `tests/storage-export.test.ts` (3).

Also: `tests/api.test.ts` (6: non-JSON 400, oversized 413, field errors, past date and bad function day, missing key fails safely with 500, rate limit 429 on the 7th plan) · `tests/ratelimit.test.ts` (3) · `tests/planForm.test.ts` (5: both examples valid end to end, missing essentials, function mistakes, hamper payload, error-message mapping).

Files: `tests/validators.test.ts` (21) · `tests/profiles.test.ts` (16: profile registry, input consistency, functions, venue double-booking, vendor advances, dowry, hampers) · `tests/orchestrator.test.ts` (12).

| Area | Test | Expected | Actual |
|---|---|---|---|
| Validators | valid plan | no critical/major findings | ✅ |
| | budget overflow | `BUDGET_OVER_LIMIT`, critical, attributed to the biggest-spending task, evidence says "over by" | ✅ |
| | negative / NaN amounts | `BUDGET_INVALID_AMOUNT` × 2 | ✅ |
| | duplicated line | `BUDGET_DUPLICATE_LINE` | ✅ |
| | contingency 0 | `BUDGET_LOW_CONTINGENCY` | ✅ |
| | ₹10/guest | `GUEST_BUDGET_EXTREMELY_LOW`, kind = heuristic | ✅ |
| | end before start | `SCHEDULE_END_BEFORE_START` | ✅ |
| | overlapping exclusive items | `SCHEDULE_CONFLICT` with minutes; parallel tracks ignored | ✅ |
| | overlap on different days | no conflict | ✅ |
| | activity on day 3 of a 1-day event | `SCHEDULE_OUTSIDE_EVENT_DAYS` | ✅ |
| | past / post-event deadlines | `CHECKLIST_DUE_IN_PAST`, `CHECKLIST_DUE_AFTER_EVENT` | ✅ |
| | post-event wrap-up task | minor, not major | ✅ |
| | empty checklist | `MISSING_SECTION` | ✅ |
| | task with no output | `TASK_NOT_COVERED` | ✅ |
| | budget task covered by the budget section | not flagged | ✅ |
| | task graph | unknown deps + cycles detected; valid DAG accepted | ✅ |
| | dependent propagation | `affectedTasks(["T2"]) = [T2, T4]` | ✅ |
| | invalid inputs | schema rejects bad type/date/budget/guests; past date + inverted hours rejected | ✅ |
| Orchestrator | normal plan | Validated, 3 calls, no revision | ✅ |
| | budget overflow | revise T2 + dependent T4 → overflow resolved in round 2 → Validated | ✅ |
| | conflicting schedule | code catches it, T3 revised, Validated | ✅ |
| | correction loop hits max | exactly 3 Workhorse calls (draft + 2), 7 total, status **Unresolved**, issue marked unresolved | ✅ |
| | AI issue fixed | marked resolved; trade-off recorded → "Feasible with compromises" | ✅ |
| | malformed output | one repair call containing `<validation_errors>` → success; warning event emitted | ✅ |
| | malformed twice | rejects with a retryable error, **no plan produced** | ✅ |
| | API failure | error propagates (UI shows retry) | ✅ |
| | cyclic task graph | Mastermind re-plans | ✅ |
| | prompt injection in preferences | stays inside `<user_data>` | ✅ |
| | merge | untouched tasks kept, revised replaced, ids renumbered | ✅ |

## 2. Real end-to-end runs (Gemini `gemini-3.5-flash-lite`, local server)

### Prompts v1.0, birthday (30 guests, ₹20,000)
`docs/runs/2026-12-09_birthday_v1.0-prompts.ndjson`. **Unresolved**, 7 calls, 23 s. The loop worked mechanically, but it exposed two prompt defects (₹0 placeholder line; critic invented a venue-access rule). Fixed in v1.1 (see BUILD_LOG).

### Prompts v1.1, four scenarios in parallel (logs overwritten by the v1.2 run; results transcribed from the console)
| Scenario | Status | Notes |
|---|---|---|
| Birthday | Feasible with compromises | 5 AI issues raised, all 5 resolved |
| College fest (400, ₹1.5 L) | Unresolved | 4 resolved; 1 major AI issue (track overcrowding) still open after 2 rounds |
| Tight budget (200 guests, ₹5,000) | Unresolved | ₹25/guest heuristic was blocking. Replanning can't fix that, so it was made non-blocking in v1.2 |
| Workshop (60, ₹40,000) | Unresolved | A revision **duplicated** a speaker fee → ₹42,500 over budget. The code correctly reported the overflow instead of hiding it. Led to the `BUDGET_DUPLICATE_LINE` rule in v1.2 |

### Prompts v1.2, four scenarios in parallel
| Scenario | Input | Status | Calls | Time | Spend | Issues raised → resolved / still open |
|---|---|---|---|---|---|---|
| Birthday | 30 guests, ₹20,000, superhero theme | Feasible with compromises | 7 | 29.8 s | ₹20,000 | 3 → 3 / 0 |
| College tech fest | 400 guests, ₹1,50,000, Pune | Feasible with compromises | 7 | 58.9 s | ₹1,50,000 | 6 → 5 / 1 minor |
| Technical workshop | 60 guests, ₹40,000, Bengaluru | Feasible with compromises | 7 | 24.0 s | ₹40,000 | 1 → 1 / 0 |
| Restrictive budget | 200 guests, ₹5,000 | Feasible with compromises | 7 | 26.6 s | ₹5,000 | 8 → 4 / 4 minor (incl. "₹25 per guest" heuristic) |

Notable real corrections: a registration desk added for 400 attendees, a power-load plan for hackathon laptops, catering raised from ₹187 to ₹237 per person, a contingency regression (below 5%) *caught by code after a revision* and then fixed, and adult supervision added for a kids' party.

## 3. API input validation (live server)
| Request | Expected | Actual |
|---|---|---|
| past date `2025-01-01` | 400 "Event date is in the past." | ✅ 400 |
| type "x", date "bad", budget −5, guests 2.5 | 400 with 4 field errors | ✅ 400 |
| non-JSON body | 400 "Body must be JSON." | ✅ 400 |

## 4. Browser tests (built-in browser, localhost)
| Check | Result |
|---|---|
| Example button fills all fields → Plan my event → live feed streams Mastermind's tasks, Workhorse, code checks, critic, revisions | ✅ |
| Results: verdict banner, overview metrics, Budget tab (bar, donut, itemised table, contingency, estimate disclaimer) | ✅ |
| Horizontal overflow at ~1000 px width | ❌ found → fixed (`minmax(0,1fr)` grid tracks) → ✅ |
| Unresolved issues listed by name in the verdict banner | added after review |

### Prompts v2.0–v2.2, Indian wedding (3 days, 5 functions, 350 guests, ₹25 L)
| Run | Status | Notes |
|---|---|---|
| v2.0 (`2026-12-09_indian-wedding_v2.0-prompts.ndjson`) | Feasible with compromises | 7 category-specific tasks; all 5 functions on the right days; ₹6.69 L of vendor advances; family roles used as checklist owners |
| v2.1 with hampers (`2026-12-09_indian-wedding-hampers_v2.1-prompts.ndjson`) | Unresolved | Hampers correct (140 welcome + 350 return gifts, covered by budget), but a revision duplicated an accommodation line → led to `<kept_items>` in v2.2 |
| v2.2 with hampers (browser run) | Feasible with compromises | 490 hampers, ₹2.1 L, covered by the gift budget |

## Known limitations
- AI judgements vary from run to run. The same input can end in a different status. Code checks are deterministic.
- Cost figures are model estimates, not vendor quotes.
- The rate limiter is in-memory per instance (a cost guard, not a security boundary).
- The per-guest food floor is a heuristic and can't prove adequacy.

## 5. Accessibility audit (`node scripts/a11y-audit.mjs`)
axe-core 4 (WCAG 2.0/2.1 A + AA) on `/`, `/occasions`, `/how-it-works`, `/team`, `/plan`, `/plan?example=wedding` and a 404 page, plus 25 keyboard Tab stops per page.

| Run | Result |
|---|---|
| First run | 21 issues: prohibited `aria-label` on a span (animated headline); a link name not matching its visible text; focus outlines animating in from 0 px (`transition-all`) on occasion cards and wizard buttons; contrast flags on elements still mid-fade |
| After fixes | **0 axe violations on every page**; every focus stop visibly focused (the only remaining items were the Next.js dev overlay, which doesn't exist in production) |

## Occasio 2.0 real runs (14 Dec 2026, gemini-3.5-flash-lite)
| Scenario | Expected | Actual |
|---|---|---|
| Mumbai wedding reception, 300 guests, 150 hampers | Mumbai vendors and products sourced; cited amounts equal listed price × qty; hamper unit cost = sum of items | ✅ 15 vendors, 28 products; 4 lines cited (venue, caterer, decorator, photographer), all at or above published minimums; hamper ₹589 = sum of 3 listed items. Verdict: feasible with compromises |
| Pune college fest, 400 guests | Pune vendors sourced | ✅ 13 vendors; caterer cited at ₹200/plate × 400. Verdict **unresolved**: the critic held that 2 h for judging 80–100 teams is too short (honest, unrelated to pricing) |
| Birthday in Bhopal (city not in catalog) | Vendors fall back to estimates, products still sourced | ✅ "no vendor listings for this city yet"; 4 product lines cited (balloons, lights, plates, return gifts), all exact |
| UI: Jaipur 3-day wedding example | Badges, Vendors tab, swap recompute | ✅ "₹18,85,000 of ₹22,05,950 backed by real listings"; swapping a hamper item recomputed 140 × ₹310 = ₹43,400; 2 amounts corrected to listed prices in the feed |

## Live lookup and Groq backup (14 Dec 2026, real keys)
| Scenario | Expected | Actual |
|---|---|---|
| Indore wedding (not in catalog), local | Search 4 categories, scout once, keep only verified vendors | ✅ 16 pages, scout proposed 11, code kept 3 caterers and dropped 7 (headings, prices not by the name); spot-check: the Goswami Caterer page shows "Veg Price ₹ 200 per plate" |
| Lucknow wedding, live on Cloud Run | Same, deployed | ✅ kept Vinayak Banquet & Party Hall (₹500/plate), Dastarkhwan Caterers, Buffet and Bows (from ₹80,000); plan cited 2 of them at verified prices. Verdict: feasible with compromises |
| Gemini fails on Mastermind and Critic (simulated) with real Groq backup | Those steps rerun on gpt-oss-120b and are logged; Workhorse stays on Gemini | ✅ 4 backup steps, one 24 s wait for Groq's per-minute limit, model field "gemini-3.5-flash-lite + backup openai/gpt-oss-120b (4 steps)" |
| Non-retryable Gemini error (bad key) | No backup; the real error is reported | ✅ (unit test) |

