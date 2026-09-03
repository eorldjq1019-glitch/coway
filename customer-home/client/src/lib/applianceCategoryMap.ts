import rawMap from "@shared/applianceCategoryMap.json";

export interface ApplianceCategoryMapData {
  applianceToCategories: Record<string, string[]>;
  categoryToAppliance: Record<string, string>;
}

export const applianceCategoryMap: ApplianceCategoryMapData = rawMap;
export const APPLIANCE_CATEGORIES = applianceCategoryMap.applianceToCategories;
export const CATEGORY_TO_APPLIANCE = applianceCategoryMap.categoryToAppliance;

export function getApplianceForCategory(category?: string): string {
  if (!category) return "purifier";
  return CATEGORY_TO_APPLIANCE[category] || category;
}

export function getCategoriesForAppliance(applianceId: string): string[] {
  return APPLIANCE_CATEGORIES[applianceId] || [applianceId];
}

export function isApplianceMatch(applianceId: string, category?: string): boolean {
  if (!category) return false;
  if (category === applianceId) return true;
  const validCategories = getCategoriesForAppliance(applianceId);
  return validCategories.includes(category);
}

export default applianceCategoryMap;
