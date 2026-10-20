// 카탈로그 표준 라벨과 관리자 단가표 키(AdminPartnerCommissionTab CATEGORIES)가 다른 3종을 잇는다.
import { resolveCategoryAlias } from "./categoryLabels.js";

export const COMMISSION_CATEGORY_ALIASES: Record<string, string> = {
  "인덕션": "전기레인지",
  "원바디 매트리스": "원바디",
};

export function toCommissionCategory(category?: string | null): string {
  const resolved = resolveCategoryAlias(category);
  if (!resolved) return "";
  return COMMISSION_CATEGORY_ALIASES[resolved] || resolved;
}
