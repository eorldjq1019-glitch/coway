import { describe, it, expect } from "vitest";
import { NAV_FLAG_MAP, isNavVisible } from "./adminNavFlags";

describe("adminNavFlags - Feature Flag Navigation Filter", () => {
  it("플래그 꺼짐 → 메뉴 숨김 (isNavVisible returns false)", () => {
    const flags = { ai_callcenter: false };
    expect(isNavVisible("/admin/callcenter", flags)).toBe(false);
  });

  it("플래그 켜짐 → 메뉴 보임 (isNavVisible returns true)", () => {
    const flags = { ai_callcenter: true };
    expect(isNavVisible("/admin/callcenter", flags)).toBe(true);
  });

  it("매핑에 없는 경로 → 플래그 값과 관계없이 항상 보임", () => {
    const flags = { ai_callcenter: false, partner_recruiting: false };
    expect(isNavVisible("/admin/dashboard", flags)).toBe(true);
    expect(isNavVisible("/admin/branches", flags)).toBe(true);
    expect(isNavVisible("/admin/products", flags)).toBe(true);
  });

  it("빈 플래그 객체 → 항상 보임", () => {
    expect(isNavVisible("/admin/callcenter", {})).toBe(true);
    expect(isNavVisible("/admin/partner-leads", {})).toBe(true);
    expect(isNavVisible("/admin/partner-referrals", {})).toBe(true);
  });

  it("정산 및 파트너스 플래그 매핑 무결성 검증", () => {
    expect(NAV_FLAG_MAP["/admin/callcenter"]).toBe("ai_callcenter");
    expect(NAV_FLAG_MAP["/admin/partner-leads"]).toBe("partner_recruiting");
    expect(NAV_FLAG_MAP["/admin/partner-referrals"]).toBe("payout_settlement");
    expect(NAV_FLAG_MAP["/admin/partner-hub"]).toBe("partner_recruiting");
    expect(isNavVisible("/admin/partner-referrals", { payout_settlement: false })).toBe(false);
    expect(isNavVisible("/admin/partner-referrals", { payout_settlement: true })).toBe(true);
    expect(isNavVisible("/admin/partner-leads", { partner_recruiting: false })).toBe(false);
  });
});
