/**
 * Deterministic hamper builder: fills one hamper with real branded items up to a per-hamper budget.
 * Same inputs → same hamper. Never exceeds the budget. Prefers items matching the occasion's tags,
 * anchors on the best item that fits, then adds variety (no repeated brand or near-duplicate category mix).
 */
import type { Catalog } from "./index";
import type { Product } from "./schema";

export type HamperPick = { product: Product; qty: number };
export type BuiltHamper = { items: HamperPick[]; total: number; budget: number };

export function buildHamper(catalog: Catalog, budget: number, opts: { tags?: string[]; maxItems?: number; mustInclude?: string[] } = {}): BuiltHamper {
  const tags = opts.tags ?? [];
  const maxItems = opts.maxItems ?? 5;
  const pool = catalog.products
    .filter((p) => p.category === "hamper_food" || p.category === "hamper_gift")
    .filter((p) => p.price <= budget)
    .sort((a, b) => score(b, tags) - score(a, tags) || b.price - a.price || a.id.localeCompare(b.id));

  const items: HamperPick[] = [];
  let total = 0;
  const brands = new Set<string>();
  const add = (p: Product) => {
    items.push({ product: p, qty: 1 });
    total += p.price;
    brands.add(p.brand.toLowerCase());
  };

  for (const id of opts.mustInclude ?? []) {
    const p = catalog.products.find((x) => x.id === id);
    if (p && total + p.price <= budget && items.length < maxItems) add(p);
  }
  // anchor: the best-scoring item that uses most of the budget (keeps hampers feeling premium for the money)
  if (items.length === 0) {
    const anchor = pool.find((p) => p.price <= budget * 0.7) ?? pool[0];
    if (anchor) add(anchor);
  }
  // fill: variety first (new brands, mix of food and non-food), then anything that still fits
  for (const pass of [true, false]) {
    for (const p of pool) {
      if (items.length >= maxItems) break;
      if (items.some((i) => i.product.id === p.id)) continue;
      if (total + p.price > budget) continue;
      if (pass && brands.has(p.brand.toLowerCase())) continue;
      add(p);
    }
  }
  return { items, total: round2(total), budget };
}

/** Replace one item with another from the catalog and recompute the total (used by the hamper swap UI). */
export function swapItem(hamper: BuiltHamper, removeId: string, add: Product): BuiltHamper {
  const items = hamper.items.map((i) => (i.product.id === removeId ? { product: add, qty: i.qty } : i));
  return { items, total: round2(items.reduce((s, i) => s + i.product.price * i.qty, 0)), budget: hamper.budget };
}

const score = (p: Product, tags: string[]) => p.tags.filter((t) => tags.includes(t)).length;
const round2 = (n: number) => Math.round(n * 100) / 100;
