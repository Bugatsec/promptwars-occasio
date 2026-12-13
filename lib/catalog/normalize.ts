/**
 * "Truth from data": after Workhorse writes or revises a plan, every amount that cites a catalog PRODUCT is
 * recomputed from its listed price, and every sourced hamper's unit cost from its items. A model can choose
 * real items, but it cannot misquote their prices. Each correction is reported so the run stays transparent.
 * Vendor prices are ranges ("from ₹X"), so they're checked by validators instead of overwritten.
 */
import type { EventPlan } from "../schemas";
import { type Catalog, findProduct } from "./index";
import { SOURCED_PRICE_TOLERANCE } from "../config";

const fmt = (n: number) => Math.round(n).toLocaleString("en-IN");

export function normalizeSourced(plan: EventPlan, catalog: Catalog): { plan: EventPlan; corrections: string[] } {
  const corrections: string[] = [];

  const lines = plan.budget.lines.map((l) => {
    if (!l.sourceId) return l;
    const p = findProduct(catalog, l.sourceId);
    if (!p) return l; // unknown ids are reported by the CATALOG_REF_UNKNOWN validator
    const qty = l.quantity > 0 ? l.quantity : 1;
    const listed = Math.round(p.price * qty * 100) / 100;
    if (Math.abs(l.amount - listed) > listed * SOURCED_PRICE_TOLERANCE) {
      corrections.push(`"${l.item}": ₹${fmt(l.amount)} → ₹${fmt(listed)} (${qty} × ₹${fmt(p.price)} listed at ${p.store})`);
      return { ...l, amount: listed, quantity: qty };
    }
    return l;
  });

  const hampers = (plan.hampers ?? []).map((h) => {
    if (!h.items.length) return h;
    const known = h.items.map((i) => ({ i, p: findProduct(catalog, i.sourceId) })).filter((x) => x.p);
    if (!known.length) return h;
    const unit = Math.round(known.reduce((s, { i, p }) => s + p!.price * i.qty, 0) * 100) / 100;
    const contents = known.map(({ i, p }) => `${i.qty > 1 ? `${i.qty} × ` : ""}${p!.brand} ${p!.name}`.slice(0, 60));
    if (Math.abs(h.unitCost - unit) > unit * SOURCED_PRICE_TOLERANCE) {
      corrections.push(`"${h.name}" unit cost: ₹${fmt(h.unitCost)} → ₹${fmt(unit)} (sum of listed item prices)`);
    }
    return { ...h, unitCost: unit, contents };
  });

  return { plan: { ...plan, budget: { ...plan.budget, lines }, hampers }, corrections };
}
