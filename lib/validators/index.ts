/**
 * Deterministic validation engine (public entry point).
 *
 * Every rule is a pure, typed function. These checks are OBJECTIVE: arithmetic, time ordering, date ordering,
 * structural coverage. Subjective qualities (practicality, completeness) are left to Devil's Advocate and labelled
 * as AI judgements in the UI. `kind: "heuristic"` marks measurable proxies that signal, but do not prove, a problem.
 */
import type { EventInput, EventPlan, Task, ValidationFinding } from "../schemas";
import { guessProfile } from "../profiles";
import { checkBudgetLimit, checkDuplicateLines, checkMonetaryValues, checkPerGuestSpend } from "./budget";
import { checkScheduleConflicts, checkScheduleTimes } from "./schedule";
import { checkChecklistDates } from "./checklist";
import { checkRequiredSections, checkTaskCoverage } from "./structure";
import { runProfileValidators } from "./profile";
import { runCatalogValidators } from "./catalog";
import { type Catalog, getCatalog } from "../catalog";

export { budgetTotals, fmtMoney } from "./money";
export { checkBudgetLimit, checkDuplicateLines, checkMonetaryValues, checkPerGuestSpend } from "./budget";
export { checkScheduleConflicts, checkScheduleTimes } from "./schedule";
export { checkChecklistDates } from "./checklist";
export { checkRequiredSections, checkTaskCoverage } from "./structure";
export { affectedTasks, validateTaskGraph } from "./graph";

export function runAllValidators(
  plan: EventPlan,
  input: EventInput,
  tasks: Task[],
  today: string,
  catalog: Catalog = getCatalog(),
): ValidationFinding[] {
  return [
    ...checkRequiredSections(plan),
    ...checkMonetaryValues(plan),
    ...checkDuplicateLines(plan),
    ...checkBudgetLimit(plan, input),
    ...checkPerGuestSpend(plan, input),
    ...checkScheduleTimes(plan, input),
    ...checkScheduleConflicts(plan),
    ...checkChecklistDates(plan, input, today),
    ...checkTaskCoverage(plan, tasks),
    ...runProfileValidators(plan, input, input.category ?? guessProfile(input.eventType)),
    ...runCatalogValidators(plan, input, catalog),
  ];
}

export const VALIDATOR_CATALOG: { code: string; what: string; kind: "rule" | "heuristic" }[] = [
  { code: "MISSING_SECTION", what: "Schedule, budget and checklist each have entries", kind: "rule" },
  { code: "BUDGET_INVALID_AMOUNT", what: "Every cost is finite and non-negative", kind: "rule" },
  { code: "BUDGET_OVER_LIMIT", what: "Line items + contingency ≤ your budget", kind: "rule" },
  { code: "BUDGET_DUPLICATE_LINE", what: "No item is budgeted twice", kind: "rule" },
  { code: "BUDGET_LOW_CONTINGENCY", what: "Contingency reserve ≥ 5% of budget", kind: "rule" },
  { code: "GUEST_*", what: "Per-guest spend above a minimum floor", kind: "heuristic" },
  { code: "SCHEDULE_END_BEFORE_START", what: "Every activity ends after it starts", kind: "rule" },
  { code: "SCHEDULE_CONFLICT", what: "No two full-audience activities overlap", kind: "rule" },
  { code: "SCHEDULE_OUTSIDE_*", what: "Activities fall within event days and hours", kind: "rule" },
  { code: "CHECKLIST_DUE_*", what: "Deadlines are between today and the event", kind: "rule" },
  { code: "TASK_NOT_COVERED", what: "Every assigned task produced output", kind: "rule" },
  { code: "FUNCTION_*", what: "Each function is scheduled on its day and within its own budget", kind: "rule" },
  { code: "VENUE_DOUBLE_BOOKED", what: "No space is used by two functions at once", kind: "rule" },
  { code: "ADVANCE_INVALID", what: "Vendor advances are between 0 and the line cost", kind: "rule" },
  { code: "HAMPERS_*", what: "Hampers meet the requested count and their cost is in the budget", kind: "rule" },
  { code: "CATALOG_*", what: "Cited products and vendors exist; amounts respect listed prices", kind: "rule" },
  { code: "VENDOR_CAPACITY", what: "A cited venue's listed capacity fits the guests", kind: "rule" },
  { code: "HAMPER_OVER_UNIT_COST", what: "Sourced hamper items fit inside the hamper's unit cost", kind: "rule" },
  { code: "PROHIBITED_ITEM", what: "No dowry items (illegal in India) in wedding plans", kind: "rule" },
];
