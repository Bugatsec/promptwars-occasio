import type { Sourcing } from "@/lib/schemas";
import { PRICE_TYPE_LABEL } from "@/lib/catalog/schema";
import { fmtMoney } from "@/lib/validators";

/** Shows where a price comes from: a real listing (with link and checked date) or an AI estimate. */
export function ListingBadge({ sourceId, sourcing, currency, quantity = 1 }: { sourceId: string; sourcing?: Sourcing; currency: string; quantity?: number }) {
  const product = sourceId ? sourcing?.products.find((p) => p.id === sourceId) : undefined;
  const vendor = sourceId && !product ? sourcing?.vendors.find((v) => v.id === sourceId) : undefined;
  if (!product && !vendor) {
    return <span className="inline-flex rounded-full bg-paper px-2 py-0.5 text-xs font-bold text-ink-3 ring-1 ring-line">AI estimate</span>;
  }
  const m = (n: number) => fmtMoney(n, currency);
  const label = product
    ? `${quantity > 1 ? `${quantity} × ` : ""}${m(product.price)} at ${product.store}`
    : `${vendor!.name}: ${PRICE_TYPE_LABEL[vendor!.priceType]} ${m(vendor!.priceMin)}${vendor!.priceMax ? `–${m(vendor!.priceMax)}` : ""}`;
  const url = product?.url ?? vendor!.url;
  const checked = product?.checkedOn ?? vendor!.checkedOn;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer noopener"
      className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-validator-soft px-2 py-0.5 text-xs font-bold text-validator ring-1 ring-validator/30 hover:underline"
      title={vendor?.live ? `Found by live web search on ${checked}; name and price were seen on this page. Not a formal quotation.` : `Published price, checked ${checked}. Not a formal quotation.`}
    >
      <span aria-hidden>✓</span>
      <span className="truncate">{vendor?.live ? "Live" : "Listed"}: {label}</span>
      <span className="sr-only">(opens the listing; price checked {checked})</span>
    </a>
  );
}

/** Share of the planned spend that is backed by real listings. */
export function listedShare(lines: { sourceId: string; amount: number }[], sourcing?: Sourcing): number {
  if (!sourcing) return 0;
  const ids = new Set([...sourcing.products.map((p) => p.id), ...sourcing.vendors.map((v) => v.id)]);
  return lines.filter((l) => l.sourceId && ids.has(l.sourceId)).reduce((s, l) => s + l.amount, 0);
}
