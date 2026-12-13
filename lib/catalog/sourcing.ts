/**
 * Sourcing step (code, no model call): choose the real listings the planners may use for this event.
 * Vendors come from the event's city; products are balanced across categories the occasion needs;
 * a starter hamper is built deterministically to the per-hamper budget.
 */
import type { EventInput, Sourcing } from "../schemas";
import type { ProfileId } from "../profiles";
import { HAMPER_BUDGET_SHARE, HAMPER_UNIT_BOUNDS, MAX_CATALOG_PRODUCTS_IN_PROMPT } from "../config";
import { type Catalog, cityFromLocation, productsFor, vendorsFor } from "./index";
import { buildHamper } from "./hamperBuilder";
import { type Product, type ProductCategory, VENDOR_CATEGORIES } from "./schema";

const OCCASION_TAGS: Record<ProfileId, string[]> = {
  indian_wedding: ["wedding", "festive", "sweet", "dryfruit"],
  wedding: ["wedding", "premium", "chocolate"],
  personal: ["kids", "sweet", "chocolate"],
  religious_cultural: ["festive", "sweet", "veg"],
  corporate: ["corporate", "premium"],
  educational: ["budget", "corporate"],
  custom: ["festive"],
};

/** Per-hamper budget: the user's count shares a slice of the total budget, kept within sensible bounds. */
export function perHamperBudget(input: EventInput): number {
  const count = Math.max(1, input.hamperCount || input.guests);
  const raw = (input.budget * HAMPER_BUDGET_SHARE) / count;
  return Math.round(Math.min(HAMPER_UNIT_BOUNDS.max, Math.max(HAMPER_UNIT_BOUNDS.min, raw)));
}

export function buildSourcing(input: EventInput, catalog: Catalog): Sourcing {
  const city = cityFromLocation(input.location);
  const vendors = city ? VENDOR_CATEGORIES.flatMap((c) => vendorsFor(catalog, city, c, input.guests)) : [];
  const tags = OCCASION_TAGS[input.category ?? "custom"];

  const categories: ProductCategory[] = ["decor", "tableware", "stationery", "return_gift"];
  if (input.wantsHampers) categories.unshift("hamper_food", "hamper_gift");
  const perCategory = Math.max(4, Math.floor(MAX_CATALOG_PRODUCTS_IN_PROMPT / categories.length));
  const products: Product[] = categories.flatMap((c) => productsFor(catalog, { categories: [c], tags, limit: perCategory })).slice(0, MAX_CATALOG_PRODUCTS_IN_PROMPT);

  let suggestedHamper: Sourcing["suggestedHamper"] = null;
  if (input.wantsHampers) {
    const built = buildHamper(catalog, perHamperBudget(input), { tags });
    if (built.items.length) {
      suggestedHamper = { items: built.items.map((i) => ({ sourceId: i.product.id, qty: i.qty })), total: built.total, budget: built.budget };
      for (const i of built.items) if (!products.some((p) => p.id === i.product.id)) products.push(i.product);
    }
  }
  return { city, vendors, products, suggestedHamper, corrections: [] };
}

/** Compact JSON for the prompt: only what the planners need to choose and price items. */
export function sourcingForPrompt(s: Sourcing): string {
  return JSON.stringify({
    city: s.city ?? (s.live?.verified ? `${s.live.city} (vendors below come from a verified live web search)` : "not in catalog: use estimates for vendors"),
    vendors: s.vendors.map((v) => ({ id: v.id, name: v.name, category: v.category, priceType: v.priceType, priceMin: v.priceMin, priceMax: v.priceMax, capacity: v.capacity })),
    products: s.products.map((p) => ({ id: p.id, name: p.name, brand: p.brand, category: p.category, price: p.price, unit: p.unit })),
    suggestedHamper: s.suggestedHamper,
  });
}
