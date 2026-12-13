"""Generates PROMPTS.md from lib/prompts/*.ts so the docs always match the runtime prompts."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
def consts(path):
    src = (root / path).read_text()
    vals = dict(re.findall(r'const (\w+) = `([\s\S]*?)`;', src))
    for k, v in list(vals.items()):
        vals[k] = re.sub(r'\$\{(\w+)\}', lambda m: vals.get(m.group(1), m.group(0)), v)
    ver = re.search(r'VERSION = "([^"]+)"', src).group(1)
    users = re.findall(r'(export function \w+User[\s\S]*?\n}\n)', src)
    return vals, ver, users
out = []
out.append("""# PROMPTS — runtime agent prompts

> This file is generated from `lib/prompts/*.ts` by `scripts/gen_prompts_md.py`, so it matches what runs in production word for word.

## Design principles (apply to all three agents)
| Principle | How it is applied |
|---|---|
| One role per agent | Separate system prompts, separate output schemas, separate temperatures (Mastermind 0.5, Workhorse 0.5/0.3 revise, Critic 0.3) |
| Fixed section structure | Every prompt has ROLE · OBJECTIVE · INPUT CONTEXT · RESPONSIBILITIES · CONSTRAINTS · ALLOWED ACTIONS · OUTPUT · EVALUATION CRITERIA · FAILURE HANDLING |
| Untrusted data is fenced | User input and earlier agent outputs go inside XML-style tags (`<user_data>`, `<task_plan>`, `<plan>`) and are declared to be data, not instructions (tested in `tests/orchestrator.test.ts`) |
| Structured output | Gemini `responseJsonSchema` is generated from the same Zod schemas (`lib/schemas.ts`); every response is Zod-validated, and malformed output gets **one** repair attempt that shows the model its own output plus the exact validation errors |
| Code decides, the LLM advises | Objective checks (arithmetic, overlaps, dates, coverage) run in code and go to the critic as `<code_findings>` facts. The final status is computed in code, never asserted by a model |
| Bounded loop | At most 2 revision rounds; revisions target only the flagged tasks plus their transitive dependents (computed in code from Mastermind's `dependsOn` graph) |

## Prompt iteration history (driven by real runs, see BUILD_LOG.md)
| Version | Change | Evidence that triggered it |
|---|---|---|
| v1.0 | Initial prompts | — |
| v1.1 | Guest hours vs. venue availability defined in Workhorse **and** Critic; the budget task is covered by the budget section; critic forbidden from inventing facts and then flagging them | Birthday run: Workhorse invented a ₹0 line; critic invented a venue-access rule (`docs/runs/2026-12-09_birthday_v1.0-prompts.ndjson`) |
| scout@1.0 | New helper prompt: reads live search results and extracts vendors with prices. Code keeps a listing only if its name, price and city appear on the cited page, and the link always comes from the search result | Occasio 2.0 live lookup (Tavily + Groq) |
| v1.2 | Critic must converge (round ≥2 verifies fixes; new issues only if critical or caused by the revision). Revise prompt forbids duplicating items of non-revised tasks | Workshop run duplicated a speaker fee; critic kept moving the goalposts |

## Data flow
```
<user_data> ──► MASTERMIND ──► <task_plan> ──► WORKHORSE ──► plan
                                                   ▲            │
                         <issues>, <tasks_to_revise>, <locked_totals>   ▼
                                                   │     code validators ──► <code_findings>
                                         WORKHORSE (revise) ◄── DEVIL'S ADVOCATE ◄─┘
```
""")
for title, path, keys in [
    ("Agent 1 — Mastermind", "lib/prompts/mastermind.ts", ["MASTERMIND_SYSTEM"]),
    ("Agent 2 — Workhorse", "lib/prompts/workhorse.ts", ["WORKHORSE_SYSTEM", "WORKHORSE_REVISE_SYSTEM"]),
    ("Agent 3 — Devil's Advocate", "lib/prompts/critic.ts", ["CRITIC_SYSTEM"]),
    ("Helper — Scout (live lookup, open-weight model on Groq)", "lib/prompts/scout.ts", ["SCOUT_SYSTEM"]),
]:
    vals, ver, users = consts(path)
    out.append(f"\n## {title} (`{ver}`)\nSource: [`{path}`]({path})\n")
    for k in keys:
        out.append(f"\n### `{k}`\n\n```text\n{vals[k].strip()}\n```\n")
    out.append("\n### User message template\n\n```ts\n" + "\n".join(u.strip() for u in users) + "\n```\n")
out.append("""
## Output schemas (Zod, `lib/schemas.ts`)
- **TaskPlan**: `{ eventSummary, keyRequirements[], tasks[ {id, title, category, description, deliverables[], dependsOn[], constraints[]} ] }` (3–10 tasks)
- **EventPlan**: `{ schedule[ {id, taskId, day, start, end, title, details, location, exclusive} ], budget{ lines[ {id, taskId, category, item, amount, basis} ], contingency }, checklist[ {id, taskId, item, priority, owner, dueDate} ], risks[ {id, taskId, risk, likelihood, impact, mitigation} ], assumptions[] }`
- **Revision**: `{ schedule[], budgetLines[], contingency, checklist[], risks[], assumptions[], changeSummary[] }` (only the items of the revised tasks)
- **CriticReview**: `{ summary, issues[ {taskId, severity, area, description, evidence, suggestedFix} ], compromises[] }`

## Example (real run, abridged)
From `docs/runs/2026-12-09_fest_v1.2-prompts.ndjson` (400-guest tech fest, ₹1,50,000):
- **Mastermind** assigned 6 tasks in a dependency graph (schedule after venue → catering after schedule → budget after venue + catering → checklist last).
- **Round 1.** Code checks: only one minor finding (a cleanup task dated after the event). Devil's Advocate: catering at ₹187.50 per person is unrealistic (critical); no power-load plan for 400 laptops (critical); no transition time between sessions; no registration desk for 400 people.
- **Revision 1.** Workhorse revised T1–T6 (the flagged tasks plus everything depending on them).
- **Round 2.** Code checks caught a regression *introduced by the revision*: raising catering spend squeezed the contingency below 5% (major). The critic said catering was still tight at ₹237.50 per person.
- **Revision 2.** Workhorse revised T2–T6.
- **Round 3.** All code checks pass, with one minor AI note left (parallel tracks may stretch staff) → **Feasible with compromises**.
""")
(root / "PROMPTS.md").write_text("".join(out))
print("PROMPTS.md written,", len("".join(out)), "chars")
