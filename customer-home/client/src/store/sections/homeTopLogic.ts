import type { PriceTable, TermMonths, CareType } from "@shared/pricing";
import type { StoreCategoryNode } from "@shared/storeTypes";
import { galleryImages } from "../storePageLogic";
import { cardThumb } from "../storeTypeOptions";

export interface MinMonthlyResult {
  monthlyFee: number;
  term: TermMonths;
  careType: CareType;
}

export interface DefaultPriceCellResult {
  monthlyFee: number;
  listFee?: number;
  promoFee?: number;
  promoMonths?: number;
  term: TermMonths;
  careType: CareType;
}

export interface CategoryTile {
  slug: string;
  name: string;
  count: number;
  minFee: number | null;
  minTerm: TermMonths | null;
  minCare: CareType | null;
  iconProduct: string;
}

export interface BestCardModel {
  rank: number;
  id: string;
  name: string;
  model: string;
  thumb: string;
  listFee?: number;
  monthlyFee: number;
  term: TermMonths;
  careType: CareType;
  promo: { fee: number; months: number } | null;
}

export function minMonthlyFromTable(priceTable?: PriceTable | null): MinMonthlyResult | null {
  if (!priceTable?.cells) return null;
  let minResult: MinMonthlyResult | null = null;
  for (const [key, cell] of Object.entries(priceTable.cells)) {
    if (!cell || typeof cell.monthlyFee !== "number" || !Number.isFinite(cell.monthlyFee) || cell.monthlyFee <= 0) continue;
    const parts = key.split(":");
    if (parts.length !== 3) continue;
    if (parts[0] !== "general") continue;
    if (!minResult || cell.monthlyFee < minResult.monthlyFee) {
      minResult = { monthlyFee: cell.monthlyFee, term: Number(parts[1]) as TermMonths, careType: parts[2] as CareType };
    }
  }
  return minResult;
}

export function selectDefaultPriceCell(priceTable?: PriceTable | null): DefaultPriceCellResult | null {
  if (!priceTable?.cells) return null;
  const cells = priceTable.cells;
  const validTerms = (priceTable.terms || []).filter((t) => Number.isFinite(t) && t > 0).sort((a, b) => b - a);
  for (const term of validTerms) {
    const vCell = cells[`general:${term}:visit`];
    if (vCell && typeof vCell.monthlyFee === "number" && Number.isFinite(vCell.monthlyFee) && vCell.monthlyFee > 0) {
      return { monthlyFee: vCell.monthlyFee, listFee: vCell.listFee, promoFee: vCell.promoFee, promoMonths: vCell.promoMonths, term, careType: "visit" };
    }
    const sCell = cells[`general:${term}:self`];
    if (sCell && typeof sCell.monthlyFee === "number" && Number.isFinite(sCell.monthlyFee) && sCell.monthlyFee > 0) {
      return { monthlyFee: sCell.monthlyFee, listFee: sCell.listFee, promoFee: sCell.promoFee, promoMonths: sCell.promoMonths, term, careType: "self" };
    }
  }
  return null;
}

export interface FixedGroupDef {
  name: string;
  subCategories: string[];
  fallbackQuery: string;
}

export const FIXED_CATEGORY_GROUPS: FixedGroupDef[] = [
  { name: "정수기·연수기", subCategories: ["정수기", "연수기"], fallbackQuery: "정수기" },
  { name: "공기청정기", subCategories: ["공기청정기", "가습기", "제습기", "에어컨"], fallbackQuery: "공기청정기" },
  { name: "비데·의류청정기", subCategories: ["비데", "의류청정기"], fallbackQuery: "비데" },
  { name: "매트리스·침대", subCategories: ["매트리스", "침대프레임", "원바디 매트리스"], fallbackQuery: "매트리스" },
  { name: "주방가전", subCategories: ["인덕션", "음식물처리기"], fallbackQuery: "주방가전" },
  { name: "안마베드", subCategories: ["안마베드"], fallbackQuery: "안마베드" },
];

export function findCategoryLinkForGroup(tree: StoreCategoryNode[], group: FixedGroupDef): string {
  const findNode = (nodes: StoreCategoryNode[]): StoreCategoryNode | null => {
    for (const node of nodes || []) {
      if (node.visible !== false && (node.productCategories || []).some((c) => group.subCategories.includes(c))) return node;
      if (node.children?.length) {
        const childMatch = findNode(node.children);
        if (childMatch) return childMatch;
      }
    }
    return null;
  };
  const matched = findNode(tree || []);
  return matched?.slug ? `/c/${matched.slug}` : `/search?q=${encodeURIComponent(group.name)}`;
}

function summarizeProducts(products: any[]) {
  let minFee: number | null = null;
  let minTerm: TermMonths | null = null;
  let minCare: CareType | null = null;
  let iconProduct = "";
  for (const prod of products) {
    if (!iconProduct) {
      iconProduct = cardThumb(prod) || galleryImages(prod)[0] || "";
    }
    const minInfo = minMonthlyFromTable(prod?.priceTable);
    if (minInfo && (minFee === null || minInfo.monthlyFee < minFee)) {
      minFee = minInfo.monthlyFee;
      minTerm = minInfo.term;
      minCare = minInfo.careType;
    }
  }
  return { minFee, minTerm, minCare, iconProduct };
}

export function fixedGroupCategoryTiles(tree: StoreCategoryNode[], products: any[]): CategoryTile[] {
  const tiles: CategoryTile[] = [];
  for (const group of FIXED_CATEGORY_GROUPS) {
    const matched = (products || []).filter((p) => p?.category && group.subCategories.includes(p.category));
    if (matched.length === 0) continue;
    const { minFee, minTerm, minCare, iconProduct } = summarizeProducts(matched);
    const link = findCategoryLinkForGroup(tree, group);
    tiles.push({ slug: link.startsWith("/c/") ? link.slice(3) : link, name: group.name, count: matched.length, minFee, minTerm, minCare, iconProduct });
  }
  return tiles;
}

export function categoryTiles(tree: StoreCategoryNode[], products: any[]): CategoryTile[] {
  const rootNodes = (tree || []).filter((n) => !n.parentId && n.visible !== false);
  const productsById: Record<string, any> = {};
  for (const p of products || []) if (p?.id) productsById[p.id] = p;
  const result: CategoryTile[] = [];
  for (const root of rootNodes) {
    const prods = (root.productIds || []).map((id) => productsById[id]).filter(Boolean);
    if (prods.length === 0) continue;
    const { minFee, minTerm, minCare, iconProduct } = summarizeProducts(prods);
    result.push({ slug: root.slug, name: root.name, count: prods.length, minFee, minTerm, minCare, iconProduct });
  }
  return result.sort((a, b) => b.count - a.count).slice(0, 6);
}

export function bestCardModel(product: any, rank: number): BestCardModel | null {
  if (!product) return null;
  const cell = selectDefaultPriceCell(product.priceTable);
  if (!cell) return null;
  const promo = typeof cell.promoFee === "number" && typeof cell.promoMonths === "number" && cell.promoFee > 0 && cell.promoMonths > 0 && cell.promoFee < cell.monthlyFee
    ? { fee: cell.promoFee, months: cell.promoMonths }
    : null;
  return {
    rank,
    id: product.id,
    name: product.name,
    model: product.modelCode || product.model || "",
    thumb: cardThumb(product) || galleryImages(product)[0] || "",
    listFee: cell.listFee,
    monthlyFee: cell.monthlyFee,
    term: cell.term,
    careType: cell.careType,
    promo,
  };
}

export function bannerDeadlineLabel(endAt?: string | Date | null, now: Date = new Date()): string | null {
  if (!endAt) return null;
  const targetTime = new Date(endAt).getTime();
  const nowTime = now.getTime();
  if (Number.isNaN(targetTime) || targetTime < nowTime || targetTime - nowTime > 30 * 24 * 60 * 60 * 1000) return null;
  const kst = new Date(targetTime + 9 * 60 * 60 * 1000);
  return `~${kst.getUTCMonth() + 1}/${kst.getUTCDate()}`;
}

export function formatTermCare(termMonths: number, careType: string): string {
  const years = Math.floor(termMonths / 12);
  const termLabel = years > 0 && termMonths % 12 === 0 ? `${years}년` : `${termMonths}개월`;
  return `${termLabel}·${careType === "visit" ? "방문관리" : "자가관리"}`;
}
