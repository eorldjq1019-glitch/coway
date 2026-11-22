import { describe, it, expect } from "vitest";
import { NAV_FLAG_MAP, isNavVisible } from "./adminNavFlags";

describe("adminNavFlags - Feature Flag Navigation Filter", () => {
  it("플래그 꺼짐 → 메뉴 숨김 (isNavVisible returns false)", () => {
    const flags = { ai_callcenter: false };
    expect(isNavVisible("/callcenter", flags)).toBe(false);
  });

  it("플래그 켜짐 → 메뉴 보임 (isNavVisible returns true)", () => {
    const flags = { ai_callcenter: true };
    expect(isNavVisible("/callcenter", flags)).toBe(true);
  });

  it("매핑에 없는 경로 → 플래그 값과 관계없이 항상 보임", () => {
    const flags = { ai_callcenter: false, partner_recruiting: false };
    expect(isNavVisible("/dashboard", flags)).toBe(true);
    expect(isNavVisible("/branches", flags)).toBe(true);
    expect(isNavVisible("/products", flags)).toBe(true);
  });

  it("빈 플래그 객체 → 항상 보임", () => {
    expect(isNavVisible("/callcenter", {})).toBe(true);
    expect(isNavVisible("/partner-leads", {})).toBe(true);
    expect(isNavVisible("/partner-referrals", {})).toBe(true);
  });

  it("정산 및 파트너스 플래그 매핑 무결성 검증", () => {
    expect(NAV_FLAG_MAP["/callcenter"]).toBe("ai_callcenter");
    expect(NAV_FLAG_MAP["/partner-leads"]).toBe("partner_recruiting");
    expect(NAV_FLAG_MAP["/partner-dashboard"]).toBe("partner_recruiting");
    expect(NAV_FLAG_MAP["/partner-referrals"]).toBe("partner_recruiting");
    expect(NAV_FLAG_MAP["/partner-hub"]).toBe("partner_recruiting");
    expect(isNavVisible("/partner-referrals", {})).toBe(true);

    expect(isNavVisible("/partner-leads", { partner_recruiting: false })).toBe(false);
  });

  it("/ops-… 전체 주소를 그대로 넘기면 매핑에 안 걸림", () => {
    expect(isNavVisible("/ops-f4zbc3ay/callcenter", { ai_callcenter: false })).toBe(true);
  });

  it("FLAGGATE1: partner_recruiting 꺼짐 → 파트너 주소 9개 모두 숨김, 다른 주소는 그대로", () => {
    const off = { partner_recruiting: false };
    for (const p of ["/partner-leads", "/partner-referrals", "/partner-hub", "/partner-content", "/partner-frontend", "/partner-campaigns", "/partner-messages", "/partner-analytics", "/partner-settings"]) {
      expect(isNavVisible(p, off)).toBe(false);
    }
    for (const p of ["/", "/inbox", "/customers", "/pricing-rules", "/callcenter"]) expect(isNavVisible(p, off)).toBe(true);
  });
  it("FLAGGATE1: ai_callcenter 꺼짐 → /callcenter 만 숨김", () => {
    expect(isNavVisible("/callcenter", { ai_callcenter: false })).toBe(false);
    expect(isNavVisible("/partner-leads", { ai_callcenter: false })).toBe(true);
  });
  it("MENUFLAG1: 메뉴 스위치가 꺼지면 그 메뉴만 숨김", () => {
    expect(isNavVisible("/inbox", { menu_inbox: false })).toBe(false);
    expect(isNavVisible("/inbox", { menu_inbox: true })).toBe(true);
    expect(isNavVisible("/inbox", {})).toBe(true);
    expect(isNavVisible("/customers", { menu_inbox: false })).toBe(true);
    expect(isNavVisible("/", { menu_inbox: false })).toBe(true);
    expect(isNavVisible("/partner-dashboard", { partner_recruiting: true, menu_partner_dashboard: false })).toBe(false);
    expect(isNavVisible("/partner-leads", { partner_recruiting: true, menu_partner_dashboard: false })).toBe(true);
  });

  it("MENUFLAG2: menu_dashboard 꺼짐 → 첫 화면만 숨김", () => {
    expect(isNavVisible("/", { menu_dashboard: false })).toBe(false);
    expect(isNavVisible("/", { menu_dashboard: true })).toBe(true);
    expect(isNavVisible("/inbox", { menu_dashboard: false })).toBe(true);
  });
});
