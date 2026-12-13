/**
 * Occasio 2.0 catalog: real products and vendors with their PUBLISHED prices and a source link.
 * These are listing prices checked on a date, not formal quotations.
 */
import { z } from "zod";

export const PRODUCT_CATEGORIES = ["hamper_food", "hamper_gift", "return_gift", "decor", "tableware", "av_rental", "stationery"] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const VENDOR_CATEGORIES = ["venue", "caterer", "decorator", "photographer"] as const;
export type VendorCategory = (typeof VENDOR_CATEGORIES)[number];

export const SUPPORTED_CITIES = ["Mumbai", "Delhi NCR", "Bengaluru", "Pune", "Jaipur", "Hyderabad", "Raipur"] as const;

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const httpsUrl = z.string().url().refine((u) => u.startsWith("https://"), "Source links must be https");

export const ProductSchema = z.object({
  id: z.string().regex(/^p_[a-z0-9_]+$/),
  name: z.string().min(2).max(140),
  brand: z.string().min(1).max(60),
  category: z.enum(PRODUCT_CATEGORIES),
  price: z.number().positive(),
  unit: z.string().min(1).max(30),
  pack: z.string().max(80).default(""),
  store: z.string().min(2).max(60),
  url: httpsUrl,
  checkedOn: isoDay,
  tags: z.array(z.string().max(20)).max(10).default([]),
});
export type Product = z.infer<typeof ProductSchema>;

export const VendorSchema = z.object({
  id: z.string().regex(/^v_[a-z0-9_]+$/),
  name: z.string().min(2).max(120),
  city: z.string().min(2).max(40),
  category: z.enum(VENDOR_CATEGORIES),
  priceType: z.enum(["per_plate", "package_from", "per_day", "per_event"]),
  priceMin: z.number().positive(),
  priceMax: z.number().positive().optional(),
  capacity: z.number().int().positive().optional(),
  url: httpsUrl,
  source: z.string().min(2).max(80),
  checkedOn: isoDay,
  notes: z.string().max(200).default(""),
  /** Found by live search in this run (price verified on the page), not from the curated catalog. */
  live: z.boolean().optional(),
});
export type Vendor = z.infer<typeof VendorSchema>;

export const PRICE_TYPE_LABEL: Record<Vendor["priceType"], string> = {
  per_plate: "per plate",
  package_from: "packages from",
  per_day: "per day",
  per_event: "per event",
};

/** Validate raw catalog data; invalid entries are dropped (and reported) rather than trusted. */
export function parseCatalog<T>(raw: unknown, schema: z.ZodType<T>): { valid: T[]; rejected: { index: number; error: string }[] } {
  const valid: T[] = [];
  const rejected: { index: number; error: string }[] = [];
  const seen = new Set<string>();
  (Array.isArray(raw) ? raw : []).forEach((entry, index) => {
    const r = schema.safeParse(entry);
    if (!r.success) {
      rejected.push({ index, error: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") });
      return;
    }
    const id = (r.data as { id: string }).id;
    if (seen.has(id)) {
      rejected.push({ index, error: `duplicate id ${id}` });
      return;
    }
    seen.add(id);
    valid.push(r.data);
  });
  return { valid, rejected };
}
