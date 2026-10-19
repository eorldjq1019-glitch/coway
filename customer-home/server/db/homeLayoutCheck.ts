import type { StoreCategory, StoreCategoryNode, StoreBanner } from "../../shared/storeTypes.js";
import { normalizeHomeLayout, DEFAULT_HOME_LAYOUT, type SectionId } from "../../shared/homeLayout.js";
import { captureServerError } from "../_core/monitoring.js";
import { listCategoryTree } from "./storeCategories.js";
import { getPublishedProducts } from "./catalog.js";
import { listBanners } from "./storeBanners.js";

export type HomeLayoutIssueCode =
  | "NO_VISIBLE_SECTION" | "QUICK_CONSULT_HIDDEN" | "SHORTCUT_CATEGORY_HIDDEN"
  | "SHORTCUT_CATEGORY_EMPTY" | "BEST_PRODUCT_HIDDEN" | "RECOMMEND_PRODUCT_HIDDEN"
  | "BANNER_EXPIRED" | "CHECK_UNAVAILABLE";

export interface HomeLayoutIssue {
  sectionId: SectionId | "*";
  code: HomeLayoutIssueCode;
  message: string;
}

export interface HomeLayoutCheckDeps {
  categories?: Array<StoreCategory | StoreCategoryNode>;
  products?: Array<{ id: string; category?: string; visible?: boolean }>;
  banners?: StoreBanner[];
  now?: Date;
  fetchError?: Error;
}

function flattenCategories(items: Array<StoreCategory | StoreCategoryNode>): StoreCategory[] {
  const result: StoreCategory[] = [];
  function walk(list: Array<StoreCategory | StoreCategoryNode>) {
    for (const item of list) {
      result.push(item);
      if ("children" in item && Array.isArray((item as any).children)) walk((item as any).children);
    }
  }
  walk(items);
  return result;
}

export async function checkHomeLayout(
  layout: unknown,
  deps?: HomeLayoutCheckDeps
): Promise<{ issues: HomeLayoutIssue[] }> {
  const issues: HomeLayoutIssue[] = [];
  const rawObj = layout && typeof layout === "object" ? (layout as Record<string, any>) : {};
  const norm = normalizeHomeLayout(layout);

  const rawSections = Array.isArray(rawObj.sections) ? rawObj.sections : DEFAULT_HOME_LAYOUT.sections;
  const visibleSections = rawSections.filter((s: any) => s && s.visible === true);
  if (visibleSections.length === 0) {
    issues.push({
      sectionId: "hero",
      code: "NO_VISIBLE_SECTION",
      message: "노출 중인 섹션이 없습니다. 최소 1개 이상의 섹션을 노출해야 합니다.",
    });
  }

  const qc = rawSections.find((s: any) => s && s.id === "quickConsult");
  if (!qc || qc.visible !== true) {
    issues.push({
      sectionId: "quickConsult",
      code: "QUICK_CONSULT_HIDDEN",
      message: "빠른 상담 섹션은 필수 노출 항목입니다.",
    });
  }

  const isMocked = deps !== undefined;
  let categories: StoreCategory[] | null = null;
  let products: Array<{ id: string; category?: string; visible?: boolean }> | null = null;
  let banners: StoreBanner[] | null = null;
  const now = deps?.now ?? new Date();

  if (isMocked) {
    if (deps?.fetchError) {
      await captureServerError(deps.fetchError, { stage: "homeLayoutCheck.mockFetch" });
      issues.push({
        sectionId: "*",
        code: "CHECK_UNAVAILABLE",
        message: "기준 데이터(분류·제품·배너) 조회 실패로 점검을 수행할 수 없습니다.",
      });
    }
    if (deps?.categories !== undefined) categories = flattenCategories(deps.categories);
    if (deps?.products !== undefined) products = deps.products;
    if (deps?.banners !== undefined) banners = deps.banners;
  } else {
    try {
      const [rawCats, rawProds, rawBanners] = await Promise.all([
        listCategoryTree({ includeHidden: true }),
        getPublishedProducts(),
        listBanners({ includeHidden: true }),
      ]);
      categories = flattenCategories(rawCats);
      products = rawProds;
      banners = rawBanners;
    } catch (err) {
      await captureServerError(err, { stage: "homeLayoutCheck.fetch" });
      issues.push({
        sectionId: "*",
        code: "CHECK_UNAVAILABLE",
        message: "기준 데이터(분류·제품·배너) 조회 실패로 점검을 수행할 수 없습니다.",
      });
    }
  }

  const shortcutGroups = Array.isArray(rawObj.categoryShortcuts) && rawObj.categoryShortcuts.length > 0
    ? rawObj.categoryShortcuts
    : norm.categoryShortcuts;

  if (categories !== null) {
    for (const group of shortcutGroups) {
      const subs: string[] = Array.isArray(group?.subCategories) ? group.subCategories : [];
      const matchingCats = categories.filter((cat) =>
        (cat.productCategories || []).some((pc) => subs.includes(pc)) ||
        subs.includes(cat.name) ||
        subs.includes(cat.slug)
      );
      if (matchingCats.length > 0 && matchingCats.some((cat) => cat.visible === false)) {
        issues.push({
          sectionId: "categoryShortcuts",
          code: "SHORTCUT_CATEGORY_HIDDEN",
          message: `바로가기 '${group.name || ""}'의 연결 분류가 비공개 상태입니다.`,
        });
      }
    }
  }

  if (products !== null) {
    for (const group of shortcutGroups) {
      const subs: string[] = Array.isArray(group?.subCategories) ? group.subCategories : [];
      const matchingProducts = products.filter(
        (p) => p.visible !== false && p.category && subs.includes(p.category)
      );
      if (matchingProducts.length === 0) {
        issues.push({
          sectionId: "categoryShortcuts",
          code: "SHORTCUT_CATEGORY_EMPTY",
          message: `바로가기 '${group.name || ""}'에 속한 공개 제품이 없습니다.`,
        });
      }
    }
  }

  if (categories !== null && products !== null) {
    for (const cat of categories) {
      if (!cat.parentId && cat.visible !== false) {
        const invalidIds = (cat.bestProductIds || []).filter((id) => {
          const found = products?.find((p) => p.id === id);
          return !found || found.visible === false;
        });
        if (invalidIds.length > 0) {
          issues.push({
            sectionId: "best",
            code: "BEST_PRODUCT_HIDDEN",
            message: `분류 '${cat.name || cat.slug}'에 지정된 베스트 상품 중 ${invalidIds.length}개가 비공개 상태이거나 존재하지 않습니다.`,
          });
        }
      }
    }
  }

  const recIds = Array.isArray(rawObj.recommendProductIds)
    ? rawObj.recommendProductIds
    : norm.recommendProductIds;
  if (products !== null && recIds.length > 0) {
    for (const id of recIds) {
      const found = products.find((p) => p.id === id);
      if (!found || found.visible === false) {
        issues.push({
          sectionId: "recommend",
          code: "RECOMMEND_PRODUCT_HIDDEN",
          message: `추천 제품 '${id}'이(가) 비공개 상태이거나 존재하지 않습니다.`,
        });
      }
    }
  }

  if (banners !== null) {
    for (const b of banners) {
      if (b.visible !== false && b.endAt) {
        const end = new Date(b.endAt);
        if (!isNaN(end.getTime()) && end.getTime() < now.getTime()) {
          const sectionId: SectionId =
            b.kind === "benefit" ? "benefit" : b.kind === "video" ? "video" : "hero";
          issues.push({
            sectionId,
            code: "BANNER_EXPIRED",
            message: `배너 '${b.title || b.id}'의 게시 기간이 만료되었습니다.`,
          });
        }
      }
    }
  }

  return { issues };
}
