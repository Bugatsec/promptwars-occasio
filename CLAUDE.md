# CLAUDE.md — engineering instructions for Agent Trio

Solo hackathon project (PromptWars × Syntax Squad, 9 Dec 2026). Next.js 15 + TypeScript + Tailwind v4 + Zod 4 + Gemini.

## Rules
- Never commit secrets. `GEMINI_API_KEY` lives only in `.env.local` / Vercel env. Client code must never import `lib/llm.ts`.
- Final plan status is computed in code (`lib/orchestrator.ts`), never asserted by an LLM. Never fabricate agent events or errors.
- Deterministic checks live in `lib/validators/` as pure typed functions with tests in `tests/`.
- Runtime prompts live in `lib/prompts/*`; when you change one, bump its `*_VERSION` and update `PROMPTS.md`.
- All model output is untrusted: Zod-validate, render as React text only (no `dangerouslySetInnerHTML`).
- Max 2 correction rounds; max ~7 LLM calls per plan (+1 repair per malformed response), +1 scout call when live lookup runs.
- Optional keys: `TAVILY_API_KEY`, `GROQ_API_KEY` (server only). Live listings are kept only if `lib/live/verify.ts` finds name, price and city on the page; the Groq backup runs only on retryable Gemini failures.

## Commands
- `npm run dev` · `npm test` · `npm run test:coverage` · `npm run lint` · `npm run typecheck` · `npm run build` · `node scripts/a11y-audit.mjs <url>`
- Tunable numbers live in `lib/config.ts`; never inline them.

## Layout
- `app/api/plan/route.ts` — POST, streams NDJSON `OrchestrationEvent`s
- `lib/orchestrator.ts` — state machine + correction loop
- `lib/validators/index.ts` — deterministic engine
- `lib/llm.ts` — Gemini client, retries, fallback, structured parse + repair
- `lib/profiles.ts` — Event Intelligence Profiles; `lib/validators/profile.ts` — category rules
- `app/(site)` — marketing pages; `app/(app)/plan` — planner app
- `components/` — PlanWizard, AgentFeed, Results (+ `components/results/*` panels), AppShell, Footer, Cursor, fx
