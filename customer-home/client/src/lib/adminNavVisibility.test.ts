import { describe, expect, it } from "vitest";
import { MENU_FLAG_KEYS } from "@shared/adminMenuFlags";
import { adminPath } from "./adminPath";
import { buildNavFlagRecord, firstVisibleNavHref, visibleNavGroups } from "./adminNavVisibility";

const allOff = Object.fromEntries(MENU_FLAG_KEYS.map((k) => [k, false]));
const todayOff = { menu_dashboard: false, menu_inbox: false, menu_customers: false, menu_insights: false };
const showroomOff = { menu_store_site: false, menu_products: false, menu_growth: false };

describe("MENUFLAG2 adminNavVisibility", () => {
  it("buildNavFlagRecord: 메뉴 키와 기능 키를 모두 담는다", () => {
    const rec = buildNavFlagRecord((k) => k !== "menu_inbox");
    expect(rec.menu_inbox).toBe(false);
    expect(rec.menu_dashboard).toBe(true);
    expect(rec.partner_recruiting).toBe(true);
  });

  it("visibleNavGroups: 개발자 묶음은 super_admin 에게만", () => {
    expect(visibleNavGroups("president", undefined, {}).map((g) => g.id)).toEqual(["today", "showroom", "partners", "operations"]);
    expect(visibleNavGroups("super_admin", undefined, {}).map((g) => g.id)).toContain("super_admin");
  });

  it("visibleNavGroups: 꺼진 메뉴는 빠지고 빈 묶음은 사라진다", () => {
    const ids = visibleNavGroups("president", undefined, { ...todayOff }).map((g) => g.id);
    expect(ids).not.toContain("today");
  });

  it("firstVisibleNavHref: 첫 화면만 꺼지면 내 상담 목록", () => {
    expect(firstVisibleNavHref("president", undefined, { menu_dashboard: false })).toBe(adminPath("/inbox"));
  });

  it("firstVisibleNavHref: 업무 묶음이 다 꺼지면 다음 묶음 첫 메뉴", () => {
    expect(firstVisibleNavHref("president", undefined, { ...todayOff })).toBe(adminPath("/store-site"));
    expect(firstVisibleNavHref("president", undefined, { ...todayOff, ...showroomOff })).toBe(adminPath("/partner-dashboard"));
  });

  it("firstVisibleNavHref: 직급이 못 보는 묶음은 건너뛴다", () => {
    expect(firstVisibleNavHref("agent", undefined, { ...todayOff })).toBe(adminPath("/partner-dashboard"));
  });

  it("firstVisibleNavHref: 직급별 메뉴 권한(menuGrants)을 따른다", () => {
    expect(firstVisibleNavHref("agent", { partnerLeads: true }, { menu_dashboard: false })).toBe(adminPath("/partner-leads"));
  });

  it("firstVisibleNavHref: 다 꺼지면 super_admin 은 기능 스위치 화면, 그 밖은 null", () => {
    expect(firstVisibleNavHref("super_admin", undefined, allOff)).toBe(adminPath("/developer/features"));
    expect(firstVisibleNavHref("president", undefined, allOff)).toBeNull();
  });

  it("firstVisibleNavHref: 첫 화면이 켜져 있어도 첫 화면 주소는 돌려주지 않는다", () => {
    expect(firstVisibleNavHref("president", undefined, {})).toBe(adminPath("/inbox"));
  });
});
