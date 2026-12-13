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

/** True when the vendor's distinctive name words appear in the text (all of them, or at least 2 of 3+). */
export function nameAppearsIn(name: string, text: string): boolean {
  const w = words(name);
  if (w.length === 0) return false;
  const hay = ` ${words(text).join(" ")} `;
  const hits = w.filter((x) => hay.includes(` ${x} `)).length;
  return w.length <= 2 ? hits === w.length : hits >= Math.ceil(w.length * 0.66);
}
