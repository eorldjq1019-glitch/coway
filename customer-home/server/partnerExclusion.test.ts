import { describe, it, expect } from "vitest";
import { isPartnerApplication } from "./leadSourceMatch.js";

describe("PSEP1a: isPartnerApplication 판정 표", () => {
  it("source 문자열 'partner_application' -> true", () => {
    expect(isPartnerApplication({ source: "partner_application" })).toBe(true);
  });

  it("source 문자열 'partner' -> true", () => {
    expect(isPartnerApplication({ source: "partner" })).toBe(true);
  });

  it("객체 { channel: 'partner_application' } -> true", () => {
    expect(isPartnerApplication({ source: { channel: "partner_application" } })).toBe(true);
  });

  it("partnerApprovalStatus 'pending' 만 있고 source 없음 -> true", () => {
    expect(isPartnerApplication({ partnerApprovalStatus: "pending" })).toBe(true);
  });

  it("고객 { source: { channel: 'home_form' }, partnerApprovalStatus: null } -> false", () => {
    expect(isPartnerApplication({ source: { channel: "home_form" }, partnerApprovalStatus: null })).toBe(false);
  });

  it("고객 source 문자열 'promo' -> false", () => {
    expect(isPartnerApplication({ source: "promo" })).toBe(false);
  });

  it("source 없음·partnerApprovalStatus 없음 -> false", () => {
    expect(isPartnerApplication({})).toBe(false);
  });

  it("null·undefined 문서 -> false", () => {
    expect(isPartnerApplication(null)).toBe(false);
    expect(isPartnerApplication(undefined)).toBe(false);
  });

  it("issuedReferralCode 존재하는 경우 -> true", () => {
    expect(isPartnerApplication({ issuedReferralCode: "COWAY123" })).toBe(true);
  });

  it("DocumentSnapshot 형태(data() 함수) 지원", () => {
    const snap = { data: () => ({ source: "partner_application" }) };
    expect(isPartnerApplication(snap)).toBe(true);
    const snapCustomer = { data: () => ({ source: "home_form" }) };
    expect(isPartnerApplication(snapCustomer)).toBe(false);
  });
});
