import type { PriceTable, TermMonths, CareType } from "@shared/pricing";

export interface TypeOptionItem {
  typeLabel: string | null;
  variantModelCodes: string[];
  officialModelCodes: string[];
  priceTable: PriceTable;
}

export interface CellExtras {
  listFee: number | null;
  promoFee: number | null;
  promoMonths: number | null;
}

export function typeOptionsOf(product: any): TypeOptionItem[] {
  if (!product || !Array.isArray(product.typeOptions)) return [];
  return product.typeOptions.filter((opt: any) => {
    if (!opt || typeof opt !== "object" || !opt.priceTable?.cells) return false;
    const cells = opt.priceTable.cells;
    return Object.values(cells).some((c: any) => c && typeof c.monthlyFee === "number" && c.monthlyFee > 0);
  });
}

export function showTypeButtons(options: TypeOptionItem[] | null | undefined): boolean {
  if (!options || options.length < 2) return false;
  return options.every((opt) => typeof opt.typeLabel === "string" && opt.typeLabel.trim().length > 0);
}

export function activePriceTable(product: any, typeIndex: number): PriceTable | null | undefined {
  const options = typeOptionsOf(product);
  if (options.length > 0 && typeof typeIndex === "number" && typeIndex >= 0 && typeIndex < options.length) {
    return options[typeIndex].priceTable;
  }
  return product?.priceTable ?? null;
}

export function variantsForType(variants: any[] | null | undefined, option?: TypeOptionItem | null): any[] {
  const all = Array.isArray(variants) ? variants : [];
  if (!option || !Array.isArray(option.variantModelCodes) || option.variantModelCodes.length === 0) {
    return all;
  }
  const codes = new Set(option.variantModelCodes);
  const filtered = all.filter((v: any) => v && typeof v.modelCode === "string" && codes.has(v.modelCode));
  return filtered.length > 0 ? filtered : all;
}

export function cellExtras(
  priceTable: PriceTable | null | undefined,
  term: TermMonths,
  careType: CareType
): CellExtras {
  const defaultExtras: CellExtras = { listFee: null, promoFee: null, promoMonths: null };
  if (!priceTable?.cells) return defaultExtras;

  const cell = priceTable.cells[`general:${term}:${careType}`];
  if (!cell) return defaultExtras;

  return {
    listFee: typeof cell.listFee === "number" && cell.listFee > 0 ? cell.listFee : null,
    promoFee: typeof cell.promoFee === "number" && cell.promoFee > 0 ? cell.promoFee : null,
    promoMonths: typeof cell.promoMonths === "number" && cell.promoMonths > 0 ? cell.promoMonths : null,
  };
}

export function reviewTitleShown(title?: string | null, body?: string | null): boolean {
  if (!title || typeof title !== "string") return false;
  const cleanTitle = title.trim();
  if (cleanTitle.length === 0) return false;

  if (!body || typeof body !== "string") return true;

  const normalizedTitle = cleanTitle.replace(/[\s….]+$/, "").trim();
  const normalizedBody = body.trim();

  if (normalizedTitle.length > 0 && normalizedBody.startsWith(normalizedTitle)) {
    return false;
  }

  return true;
}

export function cardThumb(product: any): string {
  if (!product) return "";
  const firstVariant = Array.isArray(product.variants) && product.variants.length > 0 ? product.variants[0] : null;
  const vThumb = firstVariant?.thumbUrl?.trim?.() || firstVariant?.imageUrl?.trim?.();
  if (vThumb) return vThumb;

  const pImage = product.image?.trim?.() || product.thumbnailUrl?.trim?.() || product.imageUrl?.trim?.();
  if (pImage) return pImage;

  return "";
}
