import { describe, expect, it } from "vitest";
import { EventInputSchema, EventPlanSchema } from "@/lib/schemas";
import { normalizeSourced } from "@/lib/catalog/normalize";
import { checkCatalogRefs, checkHamperItems, checkVendorPricing } from "@/lib/validators/catalog";
import { runAllValidators } from "@/lib/validators";
import { testCatalog } from "./catalogFixtures";
import { goodPlan, tasks } from "./fixtures";

const input = EventInputSchema.parse({ eventType: "Wedding", eventDate: "2027-02-12", budget: 2_000_000, guests: 300, location: "Pune" });
const line = (over: Record<string, unknown>) => ({ id: "B9", taskId: "T2", category: "Catering", item: "Catering", amount: 0, basis: "", function: "", advance: 0, sourceId: "", quantity: 1, ...over });

describe("normalizeSourced (truth from data)", () => {
  it("recomputes cited product amounts from listed price × quantity and reports it", () => {
    const plan = EventPlanSchema.parse({ ...goodPlan(), budget: { lines: [line({ item: "Sweet boxes", sourceId: "p_sweets_box", quantity: 300, amount: 50_000 })], contingency: 10_000 } });
    const { plan: fixed, corrections } = normalizeSourced(plan, testCatalog);
    expect(fixed.budget.lines[0].amount).toBe(105_000); // 300 × ₹350
    expect(corrections[0]).toMatch(/50,000 → ₹1,05,000/);
  });
  it("leaves estimates and correctly priced lines alone", () => {
    const plan = EventPlanSchema.parse({ ...goodPlan(), budget: { lines: [line({ amount: 9_999 }), line({ id: "B8", sourceId: "p_candle", quantity: 2, amount: 500 })], contingency: 1 } });
    const { corrections } = normalizeSourced(plan, testCatalog);
    expect(corrections).toEqual([]);
  });
  it("sets a sourced hamper's unit cost and contents from its items", () => {
    const plan = EventPlanSchema.parse({
      ...goodPlan(),
      hampers: [{ id: "H1", taskId: "T2", name: "Welcome", recipients: "Guests", quantity: 100, unitCost: 300, contents: [], function: "", handover: "Check-in", items: [{ sourceId: "p_sweets_box", qty: 1 }, { sourceId: "p_candle", qty: 2 }] }],
    });
    const h = normalizeSourced(plan, testCatalog).plan.hampers[0];
    expect(h.unitCost).toBe(850);
    expect(h.contents.join(" ")).toMatch(/Mithai House/);
  });
});

describe("catalog validators", () => {
  it("flags ids that aren't in the catalog", () => {
    const plan = EventPlanSchema.parse({ ...goodPlan(), budget: { lines: [line({ sourceId: "p_made_up", amount: 10 })], contingency: 1 } });
    expect(checkCatalogRefs(plan, testCatalog).map((f) => f.code)).toEqual(["CATALOG_REF_UNKNOWN"]);
  });
  it("flags vendor lines budgeted below the published per-plate price", () => {
    const plan = EventPlanSchema.parse({ ...goodPlan(), budget: { lines: [line({ sourceId: "v_pune_cater_a", quantity: 300, amount: 150_000 })], contingency: 1 } });
    const f = checkVendorPricing(plan, input, testCatalog);
    expect(f.map((x) => x.code)).toEqual(["CATALOG_PRICE_MISMATCH"]); // 300 × ₹650 = ₹1,95,000 minimum
  });
  it("flags a cited venue that's too small for the guests", () => {
    const plan = EventPlanSchema.parse({ ...goodPlan(), budget: { lines: [line({ category: "Venue", sourceId: "v_pune_hall_small", amount: 60_000 })], contingency: 1 } });
    expect(checkVendorPricing(plan, input, testCatalog).map((x) => x.code)).toContain("VENDOR_CAPACITY");
  });
  it("flags hamper items that exceed the hamper's unit cost", () => {
    const plan = EventPlanSchema.parse({
      ...goodPlan(),
      hampers: [{ id: "H1", taskId: "T2", name: "Box", recipients: "All", quantity: 10, unitCost: 300, contents: [], function: "", handover: "", items: [{ sourceId: "p_choc_premium", qty: 1 }] }],
    });
    expect(checkHamperItems(plan, testCatalog).map((x) => x.code)).toEqual(["HAMPER_OVER_UNIT_COST"]);
  });
  it("runAllValidators includes catalog rules when given a catalog", () => {
    const plan = EventPlanSchema.parse({ ...goodPlan(), budget: { lines: [...goodPlan().budget.lines, line({ sourceId: "p_nope", amount: 1 })], contingency: 15_000 } });
    expect(runAllValidators(plan, input, tasks, "2026-12-14", testCatalog).map((f) => f.code)).toContain("CATALOG_REF_UNKNOWN");
  });
});
