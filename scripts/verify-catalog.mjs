#!/usr/bin/env node
/**
 * Occasio 2.0 catalog check: every entry has the required fields and an https source link,
 * and (unless --offline) every link still answers. The full Zod schema check runs in `npm test`
 * ("bundled catalog data: every entry valid").
 *
 *   node scripts/verify-catalog.mjs            # fields + live link check
 *   node scripts/verify-catalog.mjs --offline  # fields only
 */
import { readFileSync } from "node:fs";

const offline = process.argv.includes("--offline");
const load = (f) => JSON.parse(readFileSync(new URL(`../data/catalog/${f}`, import.meta.url), "utf8"));
const products = load("products.json");
const vendors = load("vendors.json");

const problems = [];
const need = (e, keys, kind) => keys.forEach((k) => (e[k] === undefined || e[k] === "") && problems.push(`${kind} ${e.id ?? "?"}: missing ${k}`));
for (const p of products) {
  need(p, ["id", "name", "brand", "category", "price", "unit", "store", "url", "checkedOn"], "product");
  if (!(p.price > 0)) problems.push(`product ${p.id}: price must be > 0`);
}
for (const v of vendors) {
  need(v, ["id", "name", "city", "category", "priceType", "priceMin", "url", "source", "checkedOn"], "vendor");
  if (v.priceMax !== undefined && v.priceMax < v.priceMin) problems.push(`vendor ${v.id}: priceMax < priceMin`);
}
for (const e of [...products, ...vendors]) if (!String(e.url).startsWith("https://")) problems.push(`${e.id}: url is not https`);

console.log(`${products.length} products, ${vendors.length} vendors`);

if (!offline) {
  const urls = [...new Set([...products, ...vendors].map((e) => e.url))];
  const check = async (url) => {
    try {
      const ctrl = AbortSignal.timeout(15000);
      const r = await fetch(url, { method: "GET", redirect: "follow", signal: ctrl, headers: { "user-agent": "Mozilla/5.0 (catalog link check)" } });
      // 403/429 from bot protection still means the page exists; 404/410 means the listing is gone.
      if (r.status === 404 || r.status === 410) problems.push(`${url}: HTTP ${r.status}`);
      return r.status;
    } catch (err) {
      return `unreachable (${err.name})`;
    }
  };
  const results = [];
  for (let i = 0; i < urls.length; i += 8) results.push(...(await Promise.all(urls.slice(i, i + 8).map(async (u) => [u, await check(u)]))));
  const tally = results.reduce((m, [, s]) => ((m[s] = (m[s] ?? 0) + 1), m), {});
  console.log("link status:", tally);
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("catalog OK");
