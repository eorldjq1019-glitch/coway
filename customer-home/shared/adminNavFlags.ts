/**
 * [COWAY ADMIN NAV FLAGS]
 * 관리자 네비게이션과 기능 플래그(Feature Flags) 간 매핑 및 가시성 필터
 * 순수 모듈: React / Firebase 의존성 없음
 */
import { menuFlagKeyOf } from "./adminMenuFlags.js";

/** 관리자 메뉴 경로 → 그 메뉴를 끄는 기능 플래그 키 */
export const NAV_FLAG_MAP: Record<string, string> = {
  "/callcenter": "ai_callcenter",
  "/partner-dashboard": "partner_recruiting",
  "/partner-leads": "partner_recruiting",
  "/partner-referrals": "partner_recruiting",
  "/partner-hub": "partner_recruiting",
  "/partner-content": "partner_recruiting",
  "/partner-frontend": "partner_recruiting",
  "/partner-campaigns": "partner_recruiting",
  "/partner-messages": "partner_recruiting",
  "/partner-analytics": "partner_recruiting",
  "/partner-settings": "partner_recruiting",
};

/**
 * 플래그 상태를 받아 메뉴를 걸러낸다.
 * 플래그가 매핑에 없으면 항상 통과(true).
 * 빈 플래그 객체이거나 플래그가 undefined여도 기본 통과(true).
 * 플래그가 명시적으로 false인 경우에만 숨김(false).
 */
export function isNavVisible(href: string, flags: Record<string, boolean>): boolean {
  const menuKey = menuFlagKeyOf(href);
  if (menuKey && flags[menuKey] === false) return false;
  const flagKey = NAV_FLAG_MAP[href];
  if (!flagKey) return true;
  if (flags[flagKey] === false) return false;
  return true;
}
