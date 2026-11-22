import { menuFlagCategoryLabel } from "@shared/adminMenuFlags";

export const FEATURE_FLAG_CATEGORY_LABELS: Record<string, string> = {
  SHOWROOM: "고객 화면",
  COMMERCE: "상담·견적",
  AI_CTI: "AI 상담",
  PARTNERS: "파트너스",
  SYSTEM: "시스템",
};

export const FEATURE_FLAG_SCOPE_LABELS: Record<string, string> = {
  ALL: "전체",
  ADMIN_ONLY: "관리자만",
  CLIENT_ONLY: "고객만",
};

export const FEATURE_FLAG_STATUS_LABELS: Record<string, string> = {
  LIVE: "켜짐",
  LOCKED: "꺼짐",
  ON: "켜짐",
  OFF: "꺼짐",
};

export function formatFlagCategory(category?: string | null): string {
  if (!category) return "";
  return FEATURE_FLAG_CATEGORY_LABELS[category] ?? menuFlagCategoryLabel(category) ?? category;
}

export function formatFlagScope(scope?: string | null): string {
  if (!scope) return "";
  return FEATURE_FLAG_SCOPE_LABELS[scope] ?? scope;
}

export function formatFlagStatus(status?: string | null): string {
  if (!status) return "";
  return FEATURE_FLAG_STATUS_LABELS[status] ?? status;
}

export function formatFlagSwitch(isEnabled: boolean): string {
  return isEnabled ? "켜짐" : "꺼짐";
}
