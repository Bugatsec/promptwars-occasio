/** City matching for the catalog (no data imports: safe to use in client components). */
import { SUPPORTED_CITIES } from "./schema";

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
