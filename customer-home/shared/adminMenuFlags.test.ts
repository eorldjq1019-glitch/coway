import { describe, expect, it } from "vitest";
import { MENU_FLAG_DEFS, MENU_FLAG_KEYS, isMenuFlagKey, menuFlagCategoryLabel, menuFlagKeyOf } from "./adminMenuFlags";

describe("MENUFLAG1 adminMenuFlags", () => {
  it("키는 menu_ 로 시작하고 25개이며 겹치지 않는다", () => {
    expect(MENU_FLAG_DEFS).toHaveLength(25);
    expect(new Set(MENU_FLAG_KEYS).size).toBe(25);
    for (const k of MENU_FLAG_KEYS) expect(k).toMatch(/^menu_[a-z_]+$/);
  });
  it("주소로 키를 찾고, 첫 화면은 menu_dashboard, 기능 스위치 화면은 키가 없다", () => {
    expect(menuFlagKeyOf("/partner-dashboard")).toBe("menu_partner_dashboard");
    expect(menuFlagKeyOf("/inbox")).toBe("menu_inbox");
    expect(menuFlagKeyOf("/")).toBe("menu_dashboard");
    expect(menuFlagKeyOf("/developer/features")).toBeUndefined();
  });
  it("분류 이름표", () => {
    expect(menuFlagCategoryLabel("MENU_partners")).toBe("메뉴 · 장팀장렌탈");
    expect(menuFlagCategoryLabel("MENU_super_admin")).toBe("메뉴 · 개발자");
    expect(menuFlagCategoryLabel("SYSTEM")).toBeUndefined();
    expect(menuFlagCategoryLabel("MENU_nope")).toBeUndefined();
  });
  it("메뉴 키 판별", () => {
    expect(isMenuFlagKey("menu_inbox")).toBe(true);
    expect(isMenuFlagKey("partner_recruiting")).toBe(false);
  });
});
