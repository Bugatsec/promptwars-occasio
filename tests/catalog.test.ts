import { describe, expect, it } from "vitest";
import rawProducts from "@/data/catalog/products.json";
import rawVendors from "@/data/catalog/vendors.json";
import { cityFromLocation, productsFor, vendorsFor } from "@/lib/catalog";
import { ProductSchema, VendorSchema, parseCatalog } from "@/lib/catalog/schema";
import { buildHamper, swapItem } from "@/lib/catalog/hamperBuilder";
import { testCatalog } from "./catalogFixtures";

describe("bundled catalog data", () => {
  it("every product and vendor entry is valid (https source, checked date, unique id)", () => {
    const p = parseCatalog(rawProducts, ProductSchema);
    const v = parseCatalog(rawVendors, VendorSchema);
    expect(p.rejected).toEqual([]);
    expect(v.rejected).toEqual([]);
  });
});

describe("catalog validation", () => {
  it("drops invalid and duplicate entries instead of trusting them", () => {
    const good = { id: "p_ok", name: "Good item", brand: "B", category: "decor", price: 10, unit: "pc", store: "Store", url: "https://x.example/ok", checkedOn: "2026-12-14" };
    const r = parseCatalog([good, { ...good }, { ...good, id: "p_bad", url: "http://insecure.example" }, { ...good, id: "p_neg", price: -1 }], ProductSchema);
    expect(r.valid.map((x) => x.id)).toEqual(["p_ok"]);
    expect(r.rejected).toHaveLength(3);
  });
});

describe("cityFromLocation", () => {
  it("maps common names and suburbs to supported cities", () => {
    expect(cityFromLocation("Gurgaon, Haryana")).toBe("Delhi NCR");
    expect(cityFromLocation("Bangalore")).toBe("Bengaluru");
    expect(cityFromLocation("Navi Mumbai")).toBe("Mumbai");
    expect(cityFromLocation("Jaipur, on-campus auditorium")).toBe("Jaipur");
    expect(cityFromLocation("Lucknow")).toBeNull();
  });
});

describe("selectors", () => {
  it("vendorsFor excludes venues too small for the guests, cheapest first", () => {
    expect(vendorsFor(testCatalog, "Pune", "venue", 300).map((v) => v.id)).toEqual(["v_pune_lawn", "v_pune_hall_big"]);
    expect(vendorsFor(testCatalog, "Pune", "caterer", 300).map((v) => v.id)).toEqual(["v_pune_cater_b", "v_pune_cater_a"]);
    expect(vendorsFor(testCatalog, "Mumbai", "caterer", 300)).toEqual([]);
  });
  it("productsFor filters by category and price, best tag match first", () => {
    const r = productsFor(testCatalog, { categories: ["hamper_food"], maxPrice: 700, tags: ["wedding"] });
    expect(r.map((p) => p.id)).toEqual(["p_sweets_box", "p_dryfruit_mid", "p_cookies"]);
  });
});

describe("buildHamper", () => {
  it("never exceeds the per-hamper budget and is deterministic", () => {
    for (const budget of [150, 400, 800, 1500, 3000]) {
      const a = buildHamper(testCatalog, budget, { tags: ["wedding"] });
      expect(a.total).toBeLessThanOrEqual(budget);
      expect(buildHamper(testCatalog, budget, { tags: ["wedding"] })).toEqual(a);
    }
  });
  it("prefers items matching the occasion and adds brand variety", () => {
    const h = buildHamper(testCatalog, 1200, { tags: ["wedding", "festive"] });
    expect(h.items[0].product.tags).toContain("wedding");
    const brands = h.items.map((i) => i.product.brand);
    expect(new Set(brands).size).toBe(brands.length);
  });
  it("returns an empty hamper when nothing fits", () => {
    expect(buildHamper(testCatalog, 50)).toMatchObject({ items: [], total: 0 });
  });
  it("swapItem recomputes the total from listed prices", () => {
    const h = buildHamper(testCatalog, 1200, { tags: ["wedding"] });
    const removed = h.items[0].product;
    const replacement = testCatalog.products.find((p) => p.id === "p_cookies")!;
    const s = swapItem(h, removed.id, replacement);
    expect(s.total).toBeCloseTo(h.total - removed.price + replacement.price);
  });
});
