/**
 * Every tunable number in one place. Behaviour-changing values are documented with their reason.
 */

/** Correction loop: at most this many Workhorse revisions after the first review. */
export const MAX_REVISION_ROUNDS = 2;

/** Soft wall-clock budget for one plan; no new revision round starts after this (Cloud Run timeout is 300 s). */
export const PLAN_TIME_BUDGET_MS = 200_000;

/** Per model call: request timeout and retry/fallback schedule [model, delay before attempt]. */
export const LLM_TIMEOUT_MS = 90_000;
export const LLM_RETRY_DELAYS_MS = { primary: [0, 1500], fallback: [1000, 3000] } as const;

/** Budget rules. */
export const MIN_CONTINGENCY_RATIO = 0.05; // reserve ≥ 5% of the total budget
export const UNDERUSED_BUDGET_RATIO = 0.6; // < 60% planned → heuristic warning
export const MONEY_TOLERANCE = 0.5; // currency rounding tolerance
export const GIFT_BUDGET_TOLERANCE = 1.02; // hampers may exceed gift lines by ≤ 2% (rounding of unit costs)

/** Schedule: setup/teardown windows around the guest hours. */
export const SETUP_WINDOW_MIN = 120;
export const TEARDOWN_WINDOW_MIN = 60;

/** API guards. */
export const MAX_BODY_BYTES = 8_000;
export const RATE_LIMIT = { requests: 6, windowMs: 10 * 60_000 } as const;
export const MAX_CONCURRENT_PLANS = 4;
export const MAX_EVENT_HORIZON_DAYS = 730;

/** Occasio 2.0 sourcing (catalog of real listed prices). */
export const SOURCED_PRICE_TOLERANCE = 0.01; // cited amounts must match listed price × qty within 1%
export const MAX_CATALOG_PRODUCTS_IN_PROMPT = 40;
export const MAX_VENDORS_PER_CATEGORY = 5;
export const HAMPER_BUDGET_SHARE = 0.06; // default share of the total budget for hampers when the user gives no per-hamper budget
export const HAMPER_UNIT_BOUNDS = { min: 150, max: 5000 } as const;

/** Live lookup (Tavily search + an open-weight "scout" model on Groq) and the Groq backup for Gemini. */
export const LIVE_LOOKUP = {
  resultsPerQuery: 4, // Tavily results per vendor category (advanced search: 2 credits per query)
  searchTimeoutMs: 15_000, // per Tavily request
  maxSnippetChars: 450, // per result: text around price mentions, sent to the scout model
  maxResultsToScout: 12, // only results that show prices; keeps the scout request small (free tiers cap tokens/minute)
  maxPageChars: 20_000, // per result, kept for code verification of prices
  maxVendorsPerCategory: 3, // verified live vendors kept per category
} as const;
export const GROQ_TIMEOUT_MS = 60_000;
/** Groq free tier allows 8,000 tokens/min per model; requests estimated above this are declined up front (override with GROQ_MAX_REQUEST_TOKENS on paid tiers). */
export const GROQ_MAX_REQUEST_TOKENS = 7_000;
export const GROQ_RETRY_DELAYS_MS = [0, 2000] as const;
/** On a per-minute rate limit, wait for the time Groq asks for (once), up to this long. */
export const GROQ_MAX_RATE_WAIT_MS = 35_000;
