import type { StoreCategory, StoreCategoryNode } from "../../shared/storeTypes.js";
import type { HomeLayoutIssue } from "./homeLayoutCheck.js";

export function bestHiddenIssues(
  categories: Array<StoreCategory | StoreCategoryNode> | null,
  products: Array<{ id: string; category?: string; visible?: boolean }> | null
): HomeLayoutIssue[] {
  const issues: HomeLayoutIssue[] = [];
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
  return issues;
}
