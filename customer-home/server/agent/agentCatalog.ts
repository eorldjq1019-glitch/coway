import { resolveCategoryAlias } from "../../shared/categoryLabels.js";
import { computeRentalQuote } from "../../shared/rentalQuote.js";
import { TermMonthsSchema, CareTypeSchema, DEFAULT_PRICING_RULES, type CareType, type GlobalPricingRules } from "../../shared/pricing.js";

export function isProductVisible(p: any): boolean {
  if (!p) return false;
  if (p.visible === false || p.visible === 0) return false;
  if (p.status === "discontinued" || p.status === "hidden") return false;
  if (p.isPublished === false) return false;
  return true;
}

function extractSpecSummary(p: any): string[] {
  const res: string[] = [];
  if (Array.isArray(p.specsTable)) {
    for (const s of p.specsTable) {
      if (s?.label && s?.value) res.push(`${s.label}: ${s.value}`);
      if (res.length >= 5) return res;
    }
  }
  if (Array.isArray(p.specs)) {
    for (const s of p.specs) {
      if (typeof s === "string" && s.trim()) res.push(s.trim());
      if (res.length >= 5) return res;
    }
  }
  if (res.length < 5 && p.description) {
    const d = String(p.description).trim();
    if (d) res.push(d.slice(0, 100));
  }
  return res.slice(0, 5);
}

export function toAgentProduct(product: any, origin: string) {
  const cleanOrigin = origin ? origin.replace(/\/+$/, "") : "";
  const prices: Array<{ termMonths: number; careType: string; monthlyFee: number }> = [];

  if (product.priceTable?.cells && typeof product.priceTable.cells === "object") {
    for (const [k, cell] of Object.entries(product.priceTable.cells as Record<string, any>)) {
      if (!cell || typeof cell.monthlyFee !== "number") continue;
      const parts = k.split(":");
      let termMonths = 0, careType = "";
      if (parts.length === 3 && parts[0] === "general") {
        termMonths = Number(parts[1]);
        careType = parts[2];
      } else if (parts.length === 2 && !isNaN(Number(parts[0]))) {
        termMonths = Number(parts[0]);
        careType = parts[1];
      }
      if (termMonths && careType) {
        prices.push({ termMonths, careType, monthlyFee: cell.monthlyFee });
      }
    }
    prices.sort((a, b) => a.termMonths - b.termMonths || a.careType.localeCompare(b.careType));
  }

  const terms: number[] = Array.isArray(product.priceTable?.terms) && product.priceTable.terms.length > 0
    ? [...product.priceTable.terms].map(Number).sort((a, b) => a - b)
    : Array.from(new Set(prices.map((p) => p.termMonths))).sort((a, b) => a - b);

  const careTypes: string[] = Array.isArray(product.priceTable?.careTypes) && product.priceTable.careTypes.length > 0
    ? product.priceTable.careTypes.map((c: any) => (typeof c === "string" ? c : c?.type || c?.label || "")).filter(Boolean)
    : Array.from(new Set(prices.map((p) => p.careType)));

  const updatedAt = product.updatedAt instanceof Date ? product.updatedAt.toISOString()
    : product.updatedAt ? String(product.updatedAt)
    : product.priceTable?.updatedAt ? String(product.priceTable.updatedAt)
    : new Date().toISOString();

  return {
    id: String(product.id),
    name: String(product.name || ""),
    model: String(product.model || ""),
    category: resolveCategoryAlias(product.category) || String(product.category || ""),
    url: `${cleanOrigin}/product/${product.id}`,
    imageUrl: product.image || product.imageUrl || "",
    careTypes,
    terms,
    prices,
    priceVersion: Number(product.priceTable?.version ?? product.version ?? 1),
    updatedAt,
    currency: "KRW" as const,
    vatIncluded: true as const,
    specSummary: extractSpecSummary(product),
  };
}

export interface ListAgentProductsOptions {
  category?: string;
  q?: string;
  cursor?: string;
  limit?: number;
}

export function listAgentProducts(products: any[], options: ListAgentProductsOptions = {}) {
  let filtered = products.filter(isProductVisible);

  if (options.category) {
    const targetCat = resolveCategoryAlias(options.category) || options.category;
    filtered = filtered.filter((p) => {
      const pCat = resolveCategoryAlias(p.category) || p.category;
      return pCat === targetCat || p.category === options.category;
    });
  }

  if (options.q) {
    const qLower = options.q.trim().toLowerCase();
    if (qLower) {
      filtered = filtered.filter((p) => {
        const name = String(p.name || "").toLowerCase();
        const model = String(p.model || "").toLowerCase();
        const vMatch = Array.isArray(p.variants) && p.variants.some((v: any) => String(v?.modelCode || "").toLowerCase().includes(qLower));
        return name.includes(qLower) || model.includes(qLower) || Boolean(vMatch);
      });
    }
  }

  filtered.sort((a, b) => {
    const nameCmp = String(a.name || "").localeCompare(String(b.name || ""), "ko");
    if (nameCmp !== 0) return nameCmp;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });

  const rawLimit = options.limit !== undefined ? Number(options.limit) : 10;
  const limit = Math.min(20, Math.max(1, isNaN(rawLimit) ? 10 : rawLimit));

  let startIndex = 0;
  if (options.cursor) {
    try {
      const lastId = Buffer.from(options.cursor, "base64").toString("utf8");
      const idx = filtered.findIndex((p) => String(p.id) === lastId);
      if (idx >= 0) startIndex = idx + 1;
    } catch {
      startIndex = 0;
    }
  }

  const page = filtered.slice(startIndex, startIndex + limit);
  const hasMore = startIndex + limit < filtered.length;
  const lastItem = page[page.length - 1];
  const nextCursor = hasMore && lastItem ? Buffer.from(String(lastItem.id), "utf8").toString("base64") : null;

  return {
    items: page,
    products: page,
    nextCursor,
    total: filtered.length,
  };
}

export interface QuoteForAgentParams {
  termMonths: number;
  careType: CareType;
}

export function quoteForAgent(
  product: any,
  rules: GlobalPricingRules | null | undefined,
  params: QuoteForAgentParams
) {
  if (!product || !params) return null;
  const termRes = TermMonthsSchema.safeParse(params.termMonths);
  const careRes = CareTypeSchema.safeParse(params.careType);
  if (!termRes.success || !careRes.success) return null;

  const priceTable = product.priceTable || (product.cells ? product : undefined);
  if (!priceTable?.cells) return null;

  const quoteResult = computeRentalQuote({
    priceTable,
    promotions: product.promotions || [],
    rules: rules || DEFAULT_PRICING_RULES,
    channel: "general",
    term: termRes.data,
    careType: careRes.data,
  });

  if (!quoteResult) return null;

  const monthlyFee = quoteResult.monthlyFee;
  const termMonths = termRes.data;

  return {
    productId: String(product.id || product.productId || ""),
    termMonths,
    careType: careRes.data,
    monthlyFee,
    promoMonthlyFee: quoteResult.promoMonthlyFee,
    totalRental: monthlyFee * termMonths,
    registrationFee: quoteResult.registrationFee,
    ownershipTransferMonth: quoteResult.ownershipTransferMonth,
    priceVersion: Number(quoteResult.priceTableVersion ?? priceTable.version ?? 1),
    rulesVersion: Number(quoteResult.rulesVersion ?? rules?.version ?? 1),
    computedAt: new Date().toISOString(),
  };
}
