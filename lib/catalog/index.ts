/**
 * Catalog access: loads the curated data once (validated, invalid entries dropped) and exposes
 * pure selectors. Selectors take the catalog as an argument so tests can use small fixtures.
 */
import rawProducts from "@/data/catalog/products.json";
import rawVendors from "@/data/catalog/vendors.json";
import { MAX_VENDORS_PER_CATEGORY } from "../config";
import { type Product, ProductSchema, type ProductCategory, SUPPORTED_CITIES, type Vendor, type VendorCategory, VendorSchema, parseCatalog } from "./schema";

export type Catalog = { products: Product[]; vendors: Vendor[] };

let cached: Catalog | null = null;
/** The bundled catalog (validated on first use). */
export function getCatalog(): Catalog {
  if (!cached) cached = { products: parseCatalog(rawProducts, ProductSchema).valid, vendors: parseCatalog(rawVendors, VendorSchema).valid };
  return cached;
}

const CITY_ALIASES: Record<string, (typeof SUPPORTED_CITIES)[number]> = {
  mumbai: "Mumbai",
  bombay: "Mumbai",
  "navi mumbai": "Mumbai",
  thane: "Mumbai",
  delhi: "Delhi NCR",
  "new delhi": "Delhi NCR",
  ncr: "Delhi NCR",
  gurgaon: "Delhi NCR",
  gurugram: "Delhi NCR",
  noida: "Delhi NCR",
  faridabad: "Delhi NCR",
  ghaziabad: "Delhi NCR",
  bengaluru: "Bengaluru",
  bangalore: "Bengaluru",
  pune: "Pune",
  jaipur: "Jaipur",
  hyderabad: "Hyderabad",
  secunderabad: "Hyderabad",
  raipur: "Raipur",
};

/** Map free-text location ("Jaipur, Rajasthan", "Gurgaon") to a supported catalog city, or null. */
export function cityFromLocation(location: string): (typeof SUPPORTED_CITIES)[number] | null {
  const l = location.toLowerCase();
  // longest alias first so "navi mumbai" wins over "mumbai"
  for (const alias of Object.keys(CITY_ALIASES).sort((a, b) => b.length - a.length)) {
    if (new RegExp(`\\b${alias}\\b`).test(l)) return CITY_ALIASES[alias];
  }
  return null;
}

/** Vendors in a city and category; venues too small for the guest count are excluded. Cheapest first. */
export function vendorsFor(catalog: Catalog, city: string, category: VendorCategory, guests: number, limit = MAX_VENDORS_PER_CATEGORY): Vendor[] {
  return catalog.vendors
    .filter((v) => v.city === city && v.category === category)
    .filter((v) => category !== "venue" || v.capacity === undefined || v.capacity >= guests)
    .sort((a, b) => a.priceMin - b.priceMin || a.id.localeCompare(b.id))
    .slice(0, limit);
}

const tagScore = (p: Product, tags: string[]) => p.tags.filter((t) => tags.includes(t)).length;

/** Products in the given categories under a price cap, best tag match first, then cheapest. */
export function productsFor(catalog: Catalog, opts: { categories: ProductCategory[]; maxPrice?: number; tags?: string[]; limit?: number }): Product[] {
  const tags = opts.tags ?? [];
  return catalog.products
    .filter((p) => opts.categories.includes(p.category) && (opts.maxPrice === undefined || p.price <= opts.maxPrice))
    .sort((a, b) => tagScore(b, tags) - tagScore(a, tags) || a.price - b.price || a.id.localeCompare(b.id))
    .slice(0, opts.limit ?? Infinity);
}

/** Look up a product or vendor by id. */
export function findProduct(catalog: Catalog, id: string): Product | undefined {
  return catalog.products.find((p) => p.id === id);
}
export function findVendor(catalog: Catalog, id: string): Vendor | undefined {
  return catalog.vendors.find((v) => v.id === id);
}

export { SUPPORTED_CITIES };
