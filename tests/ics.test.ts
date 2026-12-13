import { describe, expect, it } from "vitest";
import { planToIcs } from "@/lib/ics";
import { buildQuoteRequest } from "@/lib/quoteRequest";
import { EventInputSchema, type PlanResult } from "@/lib/schemas";
import { VendorSchema } from "@/lib/catalog/schema";
import { budgetTotals } from "@/lib/validators";
import { festInput, goodPlan, taskPlan } from "./fixtures";

const plan = goodPlan();
plan.schedule[0].title = "Opening, welcome; and lamp";
const r: PlanResult = { input: { ...festInput, durationDays: 2 }, taskPlan, plan, status: "validated", statusReason: "", issues: [], rounds: [], compromises: [], totals: budgetTotals(plan, festInput.budget), llmCalls: 3, model: "m", durationMs: 1 };

describe("calendar export (.ics)", () => {
  const ics = planToIcs(r, new Date("2026-12-14T10:00:00Z"));
  it("is a valid VCALENDAR with one event per schedule item and checklist deadline", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(plan.schedule.length + plan.checklist.length);
  });
  it("uses the event date + schedule day and escapes special characters", () => {
    expect(ics).toContain("DTSTART:20270120T090000");
    expect(ics).toContain("SUMMARY:Opening\\, welcome\; and lamp");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261220");
  });
  it("folds lines to 75 characters", () => {
    for (const line of ics.split("\r\n")) expect(line.length).toBeLessThanOrEqual(75);
  });
});

describe("quote request", () => {
  it("is specific: event, date, guests, city, listed price and the ask", () => {
    const v = VendorSchema.parse({ id: "v_pune_x", name: "Royal Caterers", city: "Pune", category: "caterer", priceType: "per_plate", priceMin: 650, url: "https://example.com/x", source: "test", checkedOn: "2026-12-14" });
    const input = EventInputSchema.parse({ ...festInput, functions: [{ name: "Sangeet", day: 1, guests: 250 }] });
    const q = buildQuoteRequest(v, input);
    expect(q.subject).toMatch(/College tech fest/);
    expect(q.body).toMatch(/Royal Caterers/);
    expect(q.body).toMatch(/500 guests/);
    expect(q.body).toMatch(/per plate ₹650/);
    expect(q.body).toMatch(/Sangeet \(day 1, 250 guests\)/);
  });
});
