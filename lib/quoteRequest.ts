import type { EventInput } from "./schemas";
import type { Vendor } from "./catalog/schema";
import { PRICE_TYPE_LABEL } from "./catalog/schema";

const CATEGORY_ASK: Record<Vendor["category"], string> = {
  venue: "availability and a quote for the venue",
  caterer: "a per-plate quote and menu options",
  decorator: "a decor quote",
  photographer: "a photography and videography quote",
};

/** A polite, specific quote request the organiser can send to a vendor (copy or email). */
export function buildQuoteRequest(vendor: Vendor, input: EventInput): { subject: string; body: string } {
  const date = new Date(input.eventDate + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  const days = input.durationDays > 1 ? ` (${input.durationDays} days)` : "";
  const fns = input.functions.length ? `\nFunctions: ${input.functions.map((f) => `${f.name} (day ${f.day}, ${f.guests} guests)`).join(", ")}.` : "";
  const subject = `Quote request: ${input.eventType}, ${date}`;
  const body = `Hello ${vendor.name} team,

We're planning a ${input.eventType} on ${date}${days} in ${vendor.city} for about ${input.guests} guests.${fns}

Could you please share ${CATEGORY_ASK[vendor.category]}? We saw your listing at ${PRICE_TYPE_LABEL[vendor.priceType]} ₹${vendor.priceMin.toLocaleString("en-IN")} and would like to confirm the price for our dates, what's included, and the advance and payment terms.

Thank you!`;
  return { subject, body };
}
