/**
 * Live lookup: search the web for vendors in a city, let an open-weight scout model read the results, then keep
 * only listings whose name and price are literally present in the page they came from. The link always comes
 * from the search result, never from a model.
 */
import { z } from "zod";
import { LIVE_LOOKUP } from "../config";
import { type Vendor, VENDOR_CATEGORIES, type VendorCategory, VendorSchema } from "../catalog/schema";
import { SCOUT_SYSTEM, scoutUser } from "../prompts/scout";
import type { SearchFn, SearchResult } from "./search";
import { isSpecificName, nameAppearsIn, priceAppearsIn, priceNearName } from "./verify";

export const ScoutListingSchema = z.object({
  resultIndex: z.number().int().min(1).max(100),
  name: z.string().min(2).max(120),
  category: z.enum(VENDOR_CATEGORIES),
  priceType: z.enum(["per_plate", "package_from", "per_day", "per_event"]),
  priceMin: z.number().positive(),
  priceMax: z.number().positive().optional(),
  capacity: z.number().int().positive().optional(),
  notes: z.string().max(200).optional().default(""),
});
export const ScoutOutputSchema = z.object({ listings: z.array(ScoutListingSchema).max(40) });
export type ScoutOutput = z.infer<typeof ScoutOutputSchema>;

export type LiveSummary = {
  city: string;
  queries: number;
  results: number;
  proposed: number;
  verified: number;
  dropped: string[];
  error?: string;
};

// Vendor profile pages (e.g. WedMeGood) put the vendor's name next to its published price, which is what code can verify.
const QUERIES: Record<VendorCategory, (city: string) => string> = {
  venue: (c) => `wedmegood ${c} banquet hall venue profile veg price per plate`,
  caterer: (c) => `wedmegood ${c} caterers profile veg price per plate`,
  decorator: (c) => `wedmegood ${c} wedding decorators profile starting price`,
  photographer: (c) => `wedmegood ${c} wedding photographers profile price per day`,
};

const PRICE_MARK = /₹|rs\.?\s?\d|inr|per plate|per day|onwards|starting price/gi;

/** The parts of a page around price mentions (deterministic), so the scout sees names next to prices. */
export function priceExcerpt(r: SearchResult, maxChars: number = LIVE_LOOKUP.maxSnippetChars): string {
  const text = r.pageText.replace(/\s+/g, " ");
  const windows: [number, number][] = [];
  for (const m of text.matchAll(PRICE_MARK)) {
    const a = Math.max(0, m.index - 160);
    const b = Math.min(text.length, m.index + 120);
    const last = windows[windows.length - 1];
    if (last && a <= last[1]) last[1] = b;
    else windows.push([a, b]);
  }
  const parts = windows.map(([a, b]) => text.slice(a, b));
  const out = (parts.length ? parts.join(" … ") : r.content).slice(0, maxChars);
  return out || r.title;
}

const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

/** Deterministic filter: keep a proposed listing only if the page it cites shows its name, its price and the city. */
export function verifyListings(proposed: ScoutOutput["listings"], results: SearchResult[], city: string, today: string, guests = 0): { vendors: Vendor[]; dropped: string[] } {
  const vendors: Vendor[] = [];
  const dropped: string[] = [];
  const perCategory = new Map<VendorCategory, number>();
  for (const l of proposed) {
    const r = results[l.resultIndex - 1];
    // capacity only means something for venues, and only when it is written next to the vendor's name
    const capacity = l.category === "venue" && l.capacity && r && priceNearName(l.capacity, l.name, r.pageText) ? l.capacity : undefined;
    const why = !r
      ? "cited a result that does not exist"
      : !isSpecificName(l.name, city)
        ? "generic name, not a vendor"
        : !nameAppearsIn(l.name, r.pageText)
          ? "name not on the page"
          : !priceAppearsIn(l.priceMin, r.pageText)
            ? `price ${l.priceMin} not on the page`
            : !priceNearName(l.priceMin, l.name, r.pageText)
              ? `price ${l.priceMin} not next to the name`
              : !nameAppearsIn(city, r.pageText)
                ? "page does not mention the city"
                : capacity !== undefined && guests > 0 && capacity < guests
                  ? `venue holds ${capacity}, fewer than ${guests} guests`
                  : "";
    if (why) {
      dropped.push(`${l.name}: ${why}`);
      continue;
    }
    const id = `v_live_${slug(city)}_${slug(l.name)}`.slice(0, 64).replace(/_$/, "");
    if (vendors.some((v) => v.id === id)) continue;
    if ((perCategory.get(l.category) ?? 0) >= LIVE_LOOKUP.maxVendorsPerCategory) continue;
    const host = new URL(r!.url).hostname.replace(/^www\./, "");
    const candidate = VendorSchema.safeParse({
      id,
      name: l.name,
      city,
      category: l.category,
      priceType: l.priceType,
      priceMin: l.priceMin,
      // optional numbers are kept only when they are also written on the page
      ...(l.priceMax && l.priceMax > l.priceMin && priceNearName(l.priceMax, l.name, r!.pageText) ? { priceMax: l.priceMax } : {}),
      ...(capacity ? { capacity } : {}),
      url: r!.url,
      source: `Live search: ${host}`.slice(0, 80),
      checkedOn: today,
      notes: (l.notes ?? "").slice(0, 200),
      live: true,
    });
    if (!candidate.success) {
      dropped.push(`${l.name}: failed schema checks`);
      continue;
    }
    vendors.push(candidate.data);
    perCategory.set(l.category, (perCategory.get(l.category) ?? 0) + 1);
  }
  return { vendors, dropped };
}

/** Run the searches, ask the scout once, verify in code. Never throws: failures come back in `error`. */
export async function liveLookup(
  req: { city: string; guests: number; categories?: VendorCategory[]; today: string },
  deps: { search: SearchFn; extract: (system: string, user: string) => Promise<ScoutOutput> },
): Promise<{ vendors: Vendor[]; summary: LiveSummary }> {
  const categories = req.categories ?? [...VENDOR_CATEGORIES];
  const summary: LiveSummary = { city: req.city, queries: categories.length, results: 0, proposed: 0, verified: 0, dropped: [] };
  try {
    const settled = await Promise.allSettled(categories.map((c) => deps.search(QUERIES[c](req.city))));
    const seen = new Set<string>();
    const results: SearchResult[] = [];
    for (const s of settled) {
      if (s.status !== "fulfilled") continue;
      for (const r of s.value) {
        if (seen.has(r.url)) continue;
        seen.add(r.url);
        results.push(r);
      }
    }
    summary.results = results.length;
    if (!results.length) {
      const failed = settled.find((s) => s.status === "rejected") as PromiseRejectedResult | undefined;
      if (failed) summary.error = String(failed.reason?.message ?? failed.reason).slice(0, 160);
      return { vendors: [], summary };
    }
    // Only pages that show a price are worth the scout's (rate-limited) tokens; numbering refers to `results`.
    const withPrices = results.map((r, i) => ({ r, i })).filter(({ r }) => /(₹|rs\.?)\s?\d/i.test(r.pageText)).slice(0, LIVE_LOOKUP.maxResultsToScout);
    if (!withPrices.length) return { vendors: [], summary };
    const block = withPrices.map(({ r, i }) => `[${i + 1}] ${r.title}\nURL: ${r.url}\n${priceExcerpt(r)}`).join("\n\n");
    const out = await deps.extract(SCOUT_SYSTEM, scoutUser(JSON.stringify({ city: req.city, guests: req.guests, categories }), block));
    summary.proposed = out.listings.length;
    const { vendors, dropped } = verifyListings(out.listings, results, req.city, req.today, req.guests);
    summary.verified = vendors.length;
    summary.dropped = dropped;
    return { vendors, summary };
  } catch (err) {
    summary.error = String((err as Error)?.message ?? err).slice(0, 160);
    return { vendors: [], summary };
  }
}
