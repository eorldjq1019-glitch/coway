import { listCategoryTree, resolveCategoryProducts } from "../db/storeCategories.js";
import { getPublicProduct, type StoreProductDetail } from "../db/storeProduct.js";
import { productsRouter } from "../routers/products.js";
import { listBanners } from "../db/storeBanners.js";
import { listPublicReviews } from "../db/storeReviews.js";
import type { StoreCategoryNode } from "../../shared/storeTypes.js";
import {
  STORE_HOME_TITLE,
  storeCategoryTitle,
  storeProductTitle,
  STORE_BENEFITS_TITLE,
  STORE_REVIEWS_TITLE,
} from "../../shared/storeTitles.js";
import { getPriceDisclosure, formatDisclosure, type PriceDisclosure } from "../../shared/priceDisclosure.js";

export const BENEFIT_TABS = ["promotion", "card", "gift"] as const;
export type BenefitTab = (typeof BENEFIT_TABS)[number];

export interface StoreSeoPageData {
  type: "home" | "category" | "product" | "benefits" | "reviews";
  title: string;
  description: string;
  canonicalPath: string;
  ogImage?: string;
  notFound?: boolean;
  category?: { slug: string; name: string; parent?: { slug: string; name: string } | null };
  product?: {
    id: string;
    name: string;
    model?: string;
    category?: string;
    lowestMonthlyFee: number | null;
    image?: string;
    specsTable: Array<{ label: string; value: string }>;
    terms: number[];
    careTypes: string[];
    updatedAt?: string;
    priceDisclosure?: PriceDisclosure | null;
  };
  products?: Array<{ id: string; name: string; path: string }>;
  banners?: Array<{ id: string; title: string; subtitle?: string | null }>;
  reviews?: Array<{ id: string; content?: string; rating?: number; productCategory?: string }>;
  categories: Array<{ name: string; slug: string; path: string }>;
}

export function computeLowestMonthlyFee(product: any): number | null {
  const d = getPriceDisclosure(product?.priceTable, { fallbackAsOf: product?.updatedAt });
  return d ? d.monthlyFee : null;
}

function truncate(str: string, max: number): string {
  const clean = str.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : clean.slice(0, max - 1) + "…";
}

export async function getStoreSeoData(pathname: string, params: Record<string, string> = {}): Promise<StoreSeoPageData | { notFound: true }> {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  const [tree, published] = await Promise.all([
    listCategoryTree({ includeHidden: false }),
    productsRouter.createCaller({} as any).published(),
  ]);
  const resolved = resolveCategoryProducts(tree, published);
  const commonCategories = resolved.map((r) => ({ name: r.name, slug: r.slug, path: `/c/${r.slug}` }));

  if (normalized === "/") {
    const bestProds = published.filter((p: any) => p.badge === "베스트" || p.badge === "추천").slice(0, 5);
    const topFive = (bestProds.length >= 5 ? bestProds : published.slice(0, 5)).map((p: any) => ({
      id: p.id,
      name: p.name,
      path: `/product/${p.id}`,
    }));
    return {
      type: "home",
      title: truncate("코웨이 공식대리점 온라인 쇼룸 | 렌탈 맞춤 상담", 60) || STORE_HOME_TITLE,
      description: truncate("코웨이 공식대리점 정수기, 공기청정기, 비데, 매트리스 온라인 쇼룸. 최저 렌탈료와 다양한 혜택을 확인해보세요.", 155),
      canonicalPath: "/",
      products: topFive,
      categories: commonCategories,
    };
  }

  if (normalized.startsWith("/c/")) {
    const slug = params.slug || normalized.slice(3);
    let target: StoreCategoryNode | null = null;
    let parent: StoreCategoryNode | null = null;
    for (const root of resolved) {
      if (root.slug === slug) { target = root; break; }
      for (const child of root.children) {
        if (child.slug === slug) { target = child; parent = root; break; }
      }
      if (target) break;
    }
    if (!target) return { notFound: true };
    const pIds = new Set(target.productIds || []);
    const catProds = published.filter((p: any) => pIds.has(p.id)).map((p: any) => ({
      id: p.id,
      name: p.name,
      path: `/product/${p.id}`,
    }));
    return {
      type: "category",
      title: storeCategoryTitle(target.name),
      description: truncate(`코웨이 ${target.name} 추천 모델 비교 및 월 렌탈료 안내. 공식대리점 프로모션 혜택과 상담을 제공합니다.`, 155),
      canonicalPath: `/c/${target.slug}`,
      category: { slug: target.slug, name: target.name, parent: parent ? { slug: parent.slug, name: parent.name } : null },
      products: catProds,
      categories: commonCategories,
    };
  }

  if (normalized.startsWith("/product/")) {
    const id = params.id || normalized.slice(9);
    let detail: StoreProductDetail;
    try {
      detail = await getPublicProduct(id, published);
    } catch {
      return { notFound: true };
    }
    if (!detail) return { notFound: true };
    const disclosure = getPriceDisclosure(detail.priceTable, { fallbackAsOf: detail.updatedAt });
    const lowest = disclosure ? disclosure.monthlyFee : null;
    const terms: number[] = Array.isArray(detail.priceTable?.terms) ? detail.priceTable.terms : [];
    const careTypes: string[] = Array.isArray(detail.priceTable?.careTypes)
      ? detail.priceTable.careTypes.map((c: any) => (typeof c === "string" ? c : c.label || c.type))
      : [];
    const priceText = disclosure
      ? `월 렌탈료 ${lowest?.toLocaleString("ko-KR")}원부터 (${formatDisclosure(disclosure)})`
      : (lowest ? `월 렌탈료 ${lowest.toLocaleString("ko-KR")}원부터` : "월 렌탈료 상담 안내");
    return {
      type: "product",
      title: storeProductTitle(detail.name, detail.model),
      description: truncate(`코웨이 ${detail.name} ${priceText}. 상세 스펙, 관리 방식, 약정 혜택을 확인해보세요.`, 155),
      canonicalPath: `/product/${detail.id}`,
      ogImage: detail.image || detail.detailImages?.[0],
      product: {
        id: detail.id,
        name: detail.name,
        model: detail.model,
        category: detail.category,
        lowestMonthlyFee: lowest,
        image: detail.image || detail.detailImages?.[0],
        specsTable: detail.specsTable || [],
        terms,
        careTypes,
        updatedAt: detail.updatedAt ? new Date(detail.updatedAt).toISOString() : undefined,
        priceDisclosure: disclosure,
      },
      categories: commonCategories,
    };
  }

  const isAllowedBenefit =
    normalized === "/benefits" ||
    BENEFIT_TABS.some((tab) => normalized === `/benefits/${tab}`);

  if (isAllowedBenefit) {
    const banners = await listBanners({ includeHidden: false });
    const items = banners
      .filter((b) => b.kind === "benefit" || b.kind === "gift")
      .map((b) => ({ id: b.id, title: b.title, subtitle: b.subtitle }));
    return {
      type: "benefits",
      title: STORE_BENEFITS_TITLE,
      description: truncate("코웨이 렌탈 신규 신청 고객을 위한 특별 프로모션 및 사은품 증정 혜택을 확인하세요.", 155),
      canonicalPath: normalized,
      banners: items,
      categories: commonCategories,
    };
  }

  if (normalized === "/reviews") {
    const { items } = await listPublicReviews();
    const reviews = items.map((r) => ({
      id: r.id,
      content: r.body,
      rating: r.rating,
      productCategory: r.productCategory,
    }));
    return {
      type: "reviews",
      title: STORE_REVIEWS_TITLE,
      description: truncate("코웨이 정수기, 공기청정기, 비데를 직접 설치하고 사용 중인 고객들의 생생한 후기입니다.", 155),
      canonicalPath: "/reviews",
      reviews,
      categories: commonCategories,
    };
  }

  return { notFound: true };
}
