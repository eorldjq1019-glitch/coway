import type { StoreCategoryNode, StoreBanner, StoreBannerKind, StoreReview } from "@shared/storeTypes";
import type { TermMonths, CareType, GlobalPricingRules } from "@shared/pricing";
import { storeMinMonthly, quoteFor } from "./storePrice";
import { STORE_TEXT } from "./storeTexts";

export function findCategory(tree: StoreCategoryNode[], slug: string): StoreCategoryNode | null {
  for (const node of tree || []) {
    if (node.slug === slug) return node.visible === false ? null : node;
    if (node.children?.length) {
      const found = findCategory(node.children, slug);
      if (found) return found;
    }
  }
  return null;
}

export function productsForCategory(node: StoreCategoryNode, productsById: Record<string, any>): any[] {
  return (node?.productIds || []).map((id) => productsById[id]).filter(Boolean);
}

export function reviewCategoriesFor(node: StoreCategoryNode): string[] {
  const list = node?.children?.length ? node.children.flatMap((c) => c.productCategories || []) : (node?.productCategories || []);
  return Array.from(new Set(list));
}

export function sortProducts(
  list: any[], mode: "recommend" | "price_asc" | "price_desc" | string = "recommend", _rules?: GlobalPricingRules | null
): any[] {
  return [...(list || [])].sort((a, b) => {
    if (mode === "price_asc" || mode === "price_desc") {
      const priceA = storeMinMonthly(a?.priceTable || a);
      const priceB = storeMinMonthly(b?.priceTable || b);
      if (priceA === null && priceB === null) return (a?.sortOrder ?? 999999) - (b?.sortOrder ?? 999999);
      if (priceA === null) return 1;
      if (priceB === null) return -1;
      return mode === "price_asc" ? priceA - priceB : priceB - priceA;
    }
    return (a?.sortOrder ?? 999999) - (b?.sortOrder ?? 999999);
  });
}

export function paginate<T>(list: T[], page: number, pageSize: number = 20): T[] {
  return (list || []).slice(0, Math.max(1, page) * pageSize);
}

export function searchProducts(products: any[], tree: StoreCategoryNode[], q: string): any[] {
  const query = (q || "").trim().toLowerCase();
  if (query.length < 2) return [];
  const catMap = new Map<string, string>();
  const collect = (nodes: StoreCategoryNode[]) => {
    for (const n of nodes || []) {
      if (n.slug && n.name) catMap.set(n.slug.toLowerCase(), n.name.toLowerCase());
      if (n.children) collect(n.children);
    }
  };
  collect(tree);
  return (products || []).filter((p) => {
    const name = p?.name?.toLowerCase() || "", model = (p?.modelCode || p?.model || "").toLowerCase();
    const cat = p?.category ? catMap.get(p.category.toLowerCase()) : "";
    return Boolean(name.includes(query) || model.includes(query) || (cat && cat.includes(query)));
  });
}

export function bestFive(node: StoreCategoryNode, productsById: Record<string, any>): any[] {
  const auto = productsForCategory(node, productsById);
  const bestIds = node?.bestProductIds || [];
  if (bestIds.length === 0) return auto.slice(0, 5);
  const chosen: any[] = [];
  const chosenIds = new Set<string>();
  for (const id of bestIds) {
    const prod = productsById[id];
    if (prod && !chosenIds.has(prod.id ?? id)) {
      chosen.push(prod);
      chosenIds.add(prod.id ?? id);
      if (chosen.length >= 5) return chosen;
    }
  }
  for (const prod of auto) {
    const id = prod?.id;
    if (id && !chosenIds.has(id)) {
      chosen.push(prod);
      chosenIds.add(id);
      if (chosen.length >= 5) break;
    }
  }
  return chosen;
}

export function bannersByKind(banners: StoreBanner[], kind: StoreBannerKind): StoreBanner[] {
  return (banners || []).filter((b) => b.kind === kind && b.visible !== false).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export type MemberBandResult =
  | { state: "valid"; code: string; partnerName: string } | { state: "invalid" } | { state: "error" };

export function memberBandState(res: any): MemberBandResult {
  if (!res || res.error || res instanceof Error) return { state: "error" };
  if (res.valid === true && typeof res.code === "string" && res.code.trim().length > 0) {
    return { state: "valid", code: res.code.trim(), partnerName: res.partnerName || "담당 매니저" };
  }
  return res.valid === false ? { state: "invalid" } : { state: "error" };
}

export function productTabs(
  product: any,
  rules?: GlobalPricingRules | null
): Array<{ id: "detail" | "spec" | "price" | "card"; label: string }> {
  const tabs: Array<{ id: "detail" | "spec" | "price" | "card"; label: string }> = [];
  if (product?.detailImages?.length || product?.detailsHtml) tabs.push({ id: "detail", label: STORE_TEXT.tabDetail });
  if ((product?.specsTable && Object.keys(product.specsTable).length > 0) || (product?.specs && Object.keys(product.specs).length > 0)) {
    tabs.push({ id: "spec", label: STORE_TEXT.tabSpec });
  }
  if (product?.priceTable?.cells && Object.keys(product.priceTable.cells).length > 0) {
    tabs.push({ id: "price", label: STORE_TEXT.tabPrice });
  }
  if (rules?.cards?.length) tabs.push({ id: "card", label: STORE_TEXT.tabCard });
  return tabs;
}

export function galleryImages(product: any): string[] {
  if (!product) return [];
  const images: string[] = [];
  for (const v of product.variants || []) {
    const src = (v.imageUrl?.trim()) || (v.thumbUrl?.trim()) || (product.image?.trim()) || (product.thumbnailUrl?.trim());
    if (src && !images.includes(src)) images.push(src);
  }
  const fb = (product.image?.trim()) || (product.thumbnailUrl?.trim()) || (product.imageUrl?.trim());
  if (images.length === 0 && fb) images.push(fb);
  return images;
}

export function displayQuote(product: any, rules: GlobalPricingRules | null | undefined, opts: any) {
  if (!product) return null;
  return quoteFor({ ...product, promotions: [] }, rules, opts);
}

export function ctaPayload(
  intent: "consult" | "apply" | "purchase" | "cart",
  product: any,
  selection?: { variantId?: string; term?: TermMonths; careType?: CareType },
  quote?: any
) {
  const isKnown = Boolean(quote && typeof quote.monthlyFee === "number" && Number.isFinite(quote.monthlyFee) && quote.monthlyFee > 0);
  return {
    intent,
    items: [{ productId: product.id, variantId: selection?.variantId, term: selection?.term, careType: selection?.careType }],
    productName: product.name,
    monthlyTotal: isKnown ? Math.round(quote.monthlyFee) : 0,
    unknownPriceCount: isKnown ? 0 : 1,
  };
}

export function mergeReviewPages(prev: StoreReview[], page: StoreReview[]): StoreReview[] {
  const seen = new Set<string>();
  const res: StoreReview[] = [];
  for (const r of [...(prev || []), ...(page || [])]) {
    if (!seen.has(r.id)) { seen.add(r.id); res.push(r); }
  }
  return res;
}

export function specRows(product: any): Array<{ label: string; value: string }> {
  if (!product) return [];
  const st = product.specsTable;
  const rows: Array<{ label: string; value: string }> = [];
  const add = (k: any, v: any) => {
    const label = String(k ?? "").trim();
    const value = String(v ?? "").trim();
    if (label && value) rows.push({ label, value });
  };
  if (Array.isArray(st)) {
    for (const item of st) if (item && typeof item === "object") add(item.label, item.value);
    return rows;
  }
  if (st && typeof st === "object") {
    for (const [k, v] of Object.entries(st)) if (v !== null && v !== undefined && typeof v !== "object") add(k, v);
    return rows;
  }
  return [];
}

export function colorChoices(variants: any[]): Array<{ colorName: string; variantId: string }> {
  const seen = new Set<string>();
  const list: Array<{ colorName: string; variantId: string }> = [];
  for (const v of variants || []) {
    const name = typeof v?.colorName === "string" ? v.colorName.trim() : "";
    if (name && !seen.has(name)) {
      seen.add(name);
      list.push({ colorName: name, variantId: v.id });
    }
  }
  if (list.length > 0 && list.every((c) => c.colorName === "기본")) {
    return [];
  }
  return list;
}
