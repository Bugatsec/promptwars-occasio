import type { Catalog } from "@/lib/catalog";
import { ProductSchema, VendorSchema } from "@/lib/catalog/schema";

/** Test-only catalog (example.com links): real data lives in data/catalog/*.json. */
const P = (id: string, brand: string, category: string, price: number, tags: string[] = []) =>
  ProductSchema.parse({ id, name: `${brand} ${id}`, brand, category, price, unit: "box", pack: "", store: "TestStore", url: `https://example.com/${id}`, checkedOn: "2026-12-14", tags });
const V = (id: string, city: string, category: string, priceMin: number, capacity?: number) =>
  VendorSchema.parse({ id, name: id, city, category, priceType: category === "caterer" ? "per_plate" : "package_from", priceMin, capacity, url: `https://example.com/${id}`, source: "test", checkedOn: "2026-12-14" });

export const testCatalog: Catalog = {
  products: [
    P("p_choc_premium", "ChocoLux", "hamper_food", 900, ["chocolate", "premium"]),
    P("p_dryfruit_mid", "NutCo", "hamper_food", 600, ["dryfruit", "wedding"]),
    P("p_sweets_box", "Mithai House", "hamper_food", 350, ["sweet", "festive", "wedding"]),
    P("p_cookies", "BakeWell", "hamper_food", 220, ["sweet"]),
    P("p_candle", "GlowCo", "hamper_gift", 250, ["keepsake", "festive"]),
    P("p_jute_bag", "EcoPack", "hamper_gift", 120, ["eco"]),
    P("p_plant", "GreenLeaf", "return_gift", 199, ["eco", "keepsake"]),
    P("p_lights", "BrightUp", "decor", 499, ["festive"]),
  ],
  vendors: [
    V("v_pune_hall_small", "Pune", "venue", 50000, 150),
    V("v_pune_hall_big", "Pune", "venue", 120000, 800),
    V("v_pune_lawn", "Pune", "venue", 80000),
    V("v_pune_cater_a", "Pune", "caterer", 650),
    V("v_pune_cater_b", "Pune", "caterer", 450),
    V("v_jaipur_cater", "Jaipur", "caterer", 900),
  ],
};
