/** Catalog rules (Occasio 2.0): cited items exist, vendor amounts respect published minimums, venues fit the guests. */
import type { EventInput, EventPlan, ValidationFinding } from "../schemas";
import { type Catalog, findProduct, findVendor } from "../catalog";
import { PRICE_TYPE_LABEL } from "../catalog/schema";
import { SOURCED_PRICE_TOLERANCE } from "../config";
import { fmtMoney } from "./money";

export function checkCatalogRefs(plan: EventPlan, catalog: Catalog): ValidationFinding[] {
  const out: ValidationFinding[] = [];
  const known = (id: string) => !!findProduct(catalog, id) || !!findVendor(catalog, id);
  for (const l of plan.budget.lines) {
    if (l.sourceId && !known(l.sourceId)) {
      out.push({
        code: "CATALOG_REF_UNKNOWN",
        severity: "major",
        taskId: l.taskId,
        message: `"${l.item}" cites ${l.sourceId}, which isn't in the catalog.`,
        evidence: `sourceId ${l.sourceId} not found`,
        suggestedFix: "Cite an id from the provided <catalog>, or mark the line as an estimate (empty sourceId).",
        kind: "rule",
      });
    }
  }
  for (const h of plan.hampers ?? []) {
    const unknown = h.items.filter((i) => !findProduct(catalog, i.sourceId)).map((i) => i.sourceId);
    if (unknown.length) {
      out.push({
        code: "CATALOG_REF_UNKNOWN",
        severity: "major",
        taskId: h.taskId,
        message: `"${h.name}" includes items that aren't in the catalog.`,
        evidence: unknown.join(", "),
        suggestedFix: "Use product ids from the provided <catalog> only.",
        kind: "rule",
      });
    }
  }
  return out;
}

/** Vendor prices are published minimums: a plan can't budget below them. */
export function checkVendorPricing(plan: EventPlan, input: EventInput, catalog: Catalog): ValidationFinding[] {
  const out: ValidationFinding[] = [];
  for (const l of plan.budget.lines) {
    const v = l.sourceId ? findVendor(catalog, l.sourceId) : undefined;
    if (!v) continue;
    const perUnit = v.priceType === "per_plate" || v.priceType === "per_day";
    const minimum = perUnit ? v.priceMin * Math.max(1, l.quantity) : v.priceMin;
    if (l.amount < minimum * (1 - SOURCED_PRICE_TOLERANCE)) {
      out.push({
        code: "CATALOG_PRICE_MISMATCH",
        severity: "major",
        taskId: l.taskId,
        message: `"${l.item}" is budgeted below ${v.name}'s published price.`,
        evidence: `${fmtMoney(l.amount, input.currency)} < ${PRICE_TYPE_LABEL[v.priceType]} ${fmtMoney(v.priceMin, input.currency)}${perUnit ? ` × ${l.quantity}` : ""} (${v.source}, checked ${v.checkedOn})`,
        suggestedFix: `Budget at least ${fmtMoney(minimum, input.currency)}, or pick a cheaper listed vendor.`,
        kind: "rule",
      });
    }
    if (v.category === "venue" && v.capacity !== undefined) {
      const crowd = Math.max(input.guests, ...input.functions.map((f) => f.guests));
      if (v.capacity < crowd) {
        out.push({
          code: "VENDOR_CAPACITY",
          severity: "major",
          taskId: l.taskId,
          message: `${v.name} holds ${v.capacity}, but up to ${crowd} guests are expected.`,
          evidence: `listed capacity ${v.capacity} < ${crowd}`,
          suggestedFix: "Pick a larger listed venue or split the guest list across functions.",
          kind: "rule",
        });
      }
    }
  }
  return out;
}

/** A sourced hamper's items must fit inside its unit cost (code also recomputes it from listed prices). */
export function checkHamperItems(plan: EventPlan, catalog: Catalog): ValidationFinding[] {
  const out: ValidationFinding[] = [];
  for (const h of plan.hampers ?? []) {
    if (!h.items.length) continue;
    const total = h.items.reduce((s, i) => s + (findProduct(catalog, i.sourceId)?.price ?? 0) * i.qty, 0);
    if (total > h.unitCost * (1 + SOURCED_PRICE_TOLERANCE)) {
      out.push({
        code: "HAMPER_OVER_UNIT_COST",
        severity: "major",
        taskId: h.taskId,
        message: `"${h.name}" items cost more than its unit cost.`,
        evidence: `items ${Math.round(total)} > unit cost ${Math.round(h.unitCost)}`,
        suggestedFix: "Swap in cheaper listed items or raise the unit cost within the gift budget.",
        kind: "rule",
      });
    }
  }
  return out;
}

export function runCatalogValidators(plan: EventPlan, input: EventInput, catalog: Catalog): ValidationFinding[] {
  return [...checkCatalogRefs(plan, catalog), ...checkVendorPricing(plan, input, catalog), ...checkHamperItems(plan, catalog)];
}
