import { describe, expect, it } from "vitest";
import { EventInputSchema, EventPlanSchema, checkInputConsistency } from "@/lib/schemas";
import { runAllValidators } from "@/lib/validators";
import { checkFunctions, checkHampers, checkProhibitedItems, checkVenueConflicts, checkVendorPayments } from "@/lib/validators/profile";
import { PROFILES, PROFILE_IDS, guessProfile, profileForPrompt } from "@/lib/profiles";
import { TODAY, tasks } from "./fixtures";

const wedding = EventInputSchema.parse({
  eventType: "Punjabi-Gujarati wedding",
  eventDate: "2027-02-12",
  budget: 2500000,
  guests: 350,
  durationDays: 3,
  category: "indian_wedding",
  functions: [
    { name: "Mehendi", day: 1, guests: 120, budget: 250000 },
    { name: "Sangeet", day: 2, guests: 250, budget: 450000 },
    { name: "Wedding ceremony", day: 3, guests: 350, budget: 1000000 },
  ],
});

function weddingPlan(over: Partial<Record<string, unknown>> = {}) {
  return EventPlanSchema.parse({
    schedule: [
      { id: "S1", taskId: "T3", day: 1, start: "16:00", end: "20:00", title: "Mehendi", details: "", location: "Lawn", exclusive: true, function: "Mehendi" },
      { id: "S2", taskId: "T3", day: 2, start: "19:00", end: "23:00", title: "Sangeet night", details: "", location: "Banquet hall", exclusive: true, function: "Sangeet" },
      { id: "S3", taskId: "T3", day: 3, start: "10:00", end: "14:00", title: "Pheras", details: "", location: "Lawn", exclusive: true, function: "Wedding ceremony" },
    ],
    budget: {
      lines: [
        { id: "B1", taskId: "T2", category: "Catering", item: "Mehendi lunch", amount: 200000, basis: "", function: "Mehendi", advance: 50000 },
        { id: "B2", taskId: "T2", category: "Catering", item: "Wedding feast", amount: 900000, basis: "", function: "Wedding ceremony", advance: 300000 },
      ],
      contingency: 150000,
    },
    checklist: [{ id: "C1", taskId: "T4", item: "Book lawn", priority: "high", owner: "Bride's father", dueDate: "2026-12-20" }],
    risks: [],
    assumptions: [],
    ...over,
  });
}

describe("profile registry", () => {
  it("every profile has the required knowledge fields", () => {
    for (const id of PROFILE_IDS) {
      const p = PROFILES[id];
      expect(p.label && p.guardrails.length).toBeTruthy();
      expect(JSON.parse(profileForPrompt(id)).category).toBe(p.label);
    }
  });
  it("Indian wedding profile forbids dowry and stereotyping", () => {
    const g = PROFILES.indian_wedding.guardrails.join(" ");
    expect(g).toMatch(/dowry/i);
    expect(g).toMatch(/never assume customs/i);
  });
  it("guesses categories from free text", () => {
    expect(guessProfile("Punjabi wedding with sangeet")).toBe("indian_wedding");
    expect(guessProfile("Church wedding")).toBe("wedding");
    expect(guessProfile("College hackathon")).toBe("educational");
    expect(guessProfile("Team offsite")).toBe("corporate");
  });
});

describe("input consistency", () => {
  it("accepts a valid multi-day wedding", () => expect(checkInputConsistency(wedding, TODAY)).toEqual([]));
  it("rejects function on a day beyond the event, too many guests and over-allocated function budgets", () => {
    const bad = { ...wedding, functions: [{ name: "Reception", day: 5, guests: 999, budget: 3000000 }] };
    const e = checkInputConsistency(bad, TODAY);
    expect(e.join(" ")).toMatch(/day 5/);
    expect(e.join(" ")).toMatch(/more guests/);
    expect(e.join(" ")).toMatch(/more than the total budget/);
  });
});

describe("profile validators", () => {
  it("valid wedding plan passes function checks except the missing Sangeet budget lines", () => {
    expect(checkFunctions(weddingPlan(), wedding)).toEqual([]);
  });
  it("flags missing function and wrong day", () => {
    const p = weddingPlan();
    p.schedule = p.schedule.filter((s) => s.function !== "Sangeet");
    p.schedule[1].day = 2; // ceremony moved to day 2
    const codes = checkFunctions(p, wedding).map((f) => f.code);
    expect(codes).toContain("FUNCTION_NOT_SCHEDULED");
    expect(codes).toContain("FUNCTION_WRONG_DAY");
  });
  it("flags a function over its own budget", () => {
    const p = weddingPlan();
    p.budget.lines[0].amount = 300000; // Mehendi budget 2.5L
    expect(checkFunctions(p, wedding).map((f) => f.code)).toContain("FUNCTION_OVER_BUDGET");
  });
  it("flags a venue double-booked by two functions", () => {
    const p = weddingPlan();
    p.schedule[1] = { ...p.schedule[1], day: 1, start: "18:00", end: "22:00", location: "Lawn", exclusive: false };
    expect(checkVenueConflicts(p).map((f) => f.code)).toEqual(["VENUE_DOUBLE_BOOKED"]);
  });
  it("flags invalid advances", () => {
    const p = weddingPlan();
    p.budget.lines[0].advance = 999999;
    expect(checkVendorPayments(p, wedding)[0].code).toBe("ADVANCE_INVALID");
  });
  it("flags dowry as a critical prohibited item", () => {
    const p = weddingPlan();
    p.budget.lines.push({ id: "B9", taskId: "T2", category: "Gifts", item: "Dowry items", amount: 1, basis: "", function: "", advance: 0, sourceId: "", quantity: 1 });
    const f = checkProhibitedItems(p);
    expect(f[0]).toMatchObject({ code: "PROHIBITED_ITEM", severity: "critical" });
  });
  it("runAllValidators applies profile rules only for enabled profiles", () => {
    const p = weddingPlan();
    p.budget.lines.push({ id: "B9", taskId: "T2", category: "Gifts", item: "Dahej", amount: 1, basis: "", function: "", advance: 0, sourceId: "", quantity: 1 });
    expect(runAllValidators(p, wedding, tasks, TODAY).map((f) => f.code)).toContain("PROHIBITED_ITEM");
    expect(runAllValidators(p, { ...wedding, category: "corporate", functions: [] }, tasks, TODAY).map((f) => f.code)).not.toContain("PROHIBITED_ITEM");
  });
});

describe("hampers & giveaways", () => {
  const withHampers = { ...wedding, wantsHampers: true, hamperCount: 350 };
  const hamper = (q: number, c: number) => ({ id: "H1", taskId: "T5", name: "Return gift box", recipients: "All guests", quantity: q, unitCost: c, contents: ["Dry fruits"], function: "Reception", handover: "Reception exit" });
  it("flags requested hampers that are missing", () => {
    expect(checkHampers(weddingPlan(), withHampers).map((f) => f.code)).toEqual(["HAMPERS_MISSING"]);
  });
  it("flags hampers whose cost isn't in the budget", () => {
    const p = weddingPlan({ hampers: [hamper(350, 400)] }); // ₹1,40,000 of hampers, no gift line
    expect(checkHampers(p, withHampers).map((f) => f.code)).toContain("HAMPERS_NOT_BUDGETED");
  });
  it("passes when a Hampers & gifts line covers them and the count is met", () => {
    const p = weddingPlan({ hampers: [hamper(350, 400)] });
    p.budget.lines.push({ id: "B9", taskId: "T5", category: "Hampers & gifts", item: "Return gift boxes", amount: 140000, basis: "350 × ₹400", function: "Reception", advance: 0, sourceId: "", quantity: 1 });
    expect(checkHampers(p, withHampers)).toEqual([]);
  });
  it("flags too few hampers and invalid quantities", () => {
    const p = weddingPlan({ hampers: [hamper(100, 400), { ...hamper(0, 10), id: "H2" }] });
    p.budget.lines.push({ id: "B9", taskId: "T5", category: "Hampers & gifts", item: "Boxes", amount: 1e6, basis: "", function: "", advance: 0, sourceId: "", quantity: 1 });
    const codes = checkHampers(p, withHampers).map((f) => f.code);
    expect(codes).toContain("HAMPER_COUNT_SHORT");
    expect(codes).toContain("HAMPER_INVALID");
  });
});
