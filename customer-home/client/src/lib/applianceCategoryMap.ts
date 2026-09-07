import rawMap from "@shared/applianceCategoryMap.json";
import { resolveCategoryAlias } from "@shared/categoryLabels";

export interface ApplianceCategoryMapData {
  applianceToCategories: Record<string, string[]>;
  categoryToAppliance: Record<string, string>;
}

export const applianceCategoryMap: ApplianceCategoryMapData = rawMap;
export const APPLIANCE_CATEGORIES = applianceCategoryMap.applianceToCategories;
export const CATEGORY_TO_APPLIANCE = applianceCategoryMap.categoryToAppliance;

export function getApplianceForCategory(category?: string): string {
  if (!category) return "purifier";
  const resolved = resolveCategoryAlias(category);
  return CATEGORY_TO_APPLIANCE[category] || CATEGORY_TO_APPLIANCE[resolved] || category;
}

export function getCategoriesForAppliance(applianceId: string): string[] {
  return APPLIANCE_CATEGORIES[applianceId] || [applianceId];
}

export function isApplianceMatch(applianceId: string, category?: string): boolean {
  if (!category) return false;
  const resolved = resolveCategoryAlias(category);
  if (category === applianceId || resolved === applianceId) return true;
  const validCategories = getCategoriesForAppliance(applianceId);
  return validCategories.includes(category) || validCategories.includes(resolved);
}

/**
 * 인덕션/전기레인지 매니페스트 제품 정렬/필터링 유틸리티 (C3)
 * 매니페스트 induction 첫 제품(CUP-30KS: 언더싱크 정수기 본체)을 제외/후순위화하고,
 * displayName/name에 '인덕션|전기레인지|하이라이트'가 포함된 실제 인덕션 제품을 우선 정렬
 */
export function filterAndSortInductionProducts<
  T extends { displayName?: string; name?: string; modelCodes?: string[]; model?: string; manufacturerModelNumber?: string }
>(products: T[]): T[] {
  const INDUCTION_REGEX = /인덕션|전기레인지|하이라이트/i;
  return [...products].sort((a, b) => {
    const aCode = (a.modelCodes?.[0] || a.model || a.manufacturerModelNumber || "").toUpperCase();
    const bCode = (b.modelCodes?.[0] || b.model || b.manufacturerModelNumber || "").toUpperCase();
    const aIsCup = aCode.startsWith("CUP-");
    const bIsCup = bCode.startsWith("CUP-");
    if (aIsCup && !bIsCup) return 1;
    if (!aIsCup && bIsCup) return -1;

    const aMatch = INDUCTION_REGEX.test(a.displayName || a.name || "");
    const bMatch = INDUCTION_REGEX.test(b.displayName || b.name || "");
    if (aMatch && !bMatch) return -1;
    if (!aMatch && bMatch) return 1;
    return 0;
  });
}

export default applianceCategoryMap;

