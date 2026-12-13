/**
 * Deterministic checks for live listings: a model may only report a price that is literally written in the
 * page text it came from. Pure functions, no I/O.
 */

/** Remove digit-group commas so "1,50,000" and "1,500" read as 150000 and 1500. */
export function normalizeNumbers(text: string): string {
  return text.replace(/(\d),(?=\d)/g, "$1");
}

/** True when `price` is written in `text` as a whole number (not part of a longer number). */
export function priceAppearsIn(price: number, text: string): boolean {
  if (!Number.isFinite(price) || price <= 0 || !Number.isInteger(price)) return false;
  const n = String(price);
  return new RegExp(`(?<![\\d.])${n}(?![\\d])`).test(normalizeNumbers(text));
}

const words = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
const STOP = new Set(["the", "and", "for", "pvt", "ltd", "llp", "services", "service", "events", "event"]);

const GENERIC = new Set([
  "wedding", "weddings", "venue", "venues", "hotel", "hotels", "banquet", "banquets", "hall", "halls", "lawn", "lawns", "garden", "gardens",
  "resort", "resorts", "indoor", "outdoor", "rooftop", "party", "marriage", "function", "decorator", "decorators", "decor", "decoration",
  "decorations", "caterer", "caterers", "catering", "photographer", "photographers", "photography", "studio", "best", "top", "near",
  "scheme", "sector", "road", "city", "price", "budget", "vendor", "vendors", "list", "planner", "planners",
  "vegetarian", "veg", "vegan", "non", "services", "affordable", "cheap", "luxury", "premium", "popular", "famous", "packages",
]);

/** Page and section headings, e.g. "Best 40 Banquet Halls in Butler Colony", "Affordable Venues in Sarojini Nagar". */
const HEADING = /^(the\s+)?(\d+\s|best\b|top\b|affordable\b|cheap\b|luxury\b|popular\b|list\b)|\b(in|near|around)\s+[a-z]|\b(under|below)\s+(rs|₹|\d)/i;

/** A real vendor name has at least one word that is not generic and not the city, e.g. not "Banquet Hall" or "Indore Wedding Venue". */
export function isSpecificName(name: string, city: string): boolean {
  if (HEADING.test(name.trim())) return false;
  const cityWords = new Set(words(city));
  return words(name).some((w) => !GENERIC.has(w) && !cityWords.has(w) && !/^\d+$/.test(w));
}

/** True when `price` is written within `window` characters of the vendor's name (so it is that vendor's price). */
export function priceNearName(price: number, name: string, text: string, window = 300): boolean {
  if (!priceAppearsIn(price, text)) return false;
  const t = normalizeNumbers(text.replace(/\s+/g, " "));
  const re = new RegExp(`(?<![\\d.])${price}(?![\\d])`, "g");
  const distinctive = words(name).filter((w) => !GENERIC.has(w));
  if (!distinctive.length) return false;
  for (const m of t.matchAll(re)) {
    const near = ` ${words(t.slice(Math.max(0, m.index - window), m.index + window)).join(" ")} `;
    if (distinctive.every((w) => near.includes(` ${w} `))) return true;
  }
  return false;
}

/** True when the vendor's distinctive name words appear in the text (all of them, or at least 2 of 3+). */
export function nameAppearsIn(name: string, text: string): boolean {
  const w = words(name);
  if (w.length === 0) return false;
  const hay = ` ${words(text).join(" ")} `;
  const hits = w.filter((x) => hay.includes(` ${x} `)).length;
  return w.length <= 2 ? hits === w.length : hits >= Math.ceil(w.length * 0.66);
}
