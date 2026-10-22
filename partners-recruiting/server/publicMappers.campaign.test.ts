import { describe, it, expect } from "vitest";
import { toPublicSubmitResult, toPublicCampaign, clampPublicContent } from "./publicMappers.js";

describe("publicMappers and submitConsultation public leak prevention (PL-W1A-1)", () => {
  it("toPublicSubmitResult: maps new and existing consultations correctly", () => {
    const newDoc = {
      isExisting: false,
      id: "lead-1",
      createdAt: new Date("2026-10-23T00:00:00Z"),
      completionToken: "comp-tok",
      customerToken: "cust-tok",
      confirmToken: "conf-tok",
      portalToken: "port-tok",
      assignedToUserId: "usr-1",
      name: "홍길동",
      phone: "010-9876-5432",
    };
    const resNew = toPublicSubmitResult(newDoc);
    expect(resNew).toEqual({
      isExisting: false,
      id: "lead-1",
      createdAt: new Date("2026-10-23T00:00:00Z"),
      completionToken: "comp-tok",
      customerToken: "cust-tok",
    });
    expect(Object.keys(resNew).sort()).toEqual(["completionToken", "createdAt", "customerToken", "id", "isExisting"].sort());

    const existingDoc = {
      isExisting: true,
      id: "lead-1",
      createdAt: new Date("2026-10-23T00:00:00Z"),
      completionToken: "comp-tok",
      customerToken: "cust-tok",
      confirmToken: "conf-tok",
      portalToken: "port-tok",
      assignedToUserId: "usr-1",
      name: "홍길동",
      phone: "010-9876-5432",
    };
    const resExisting = toPublicSubmitResult(existingDoc);
    expect(resExisting).toEqual({
      isExisting: true,
      createdAt: new Date("2026-10-23T00:00:00Z"),
    });
    expect(Object.keys(resExisting).sort()).toEqual(["createdAt", "isExisting"].sort());
  });

  it("toPublicCampaign: 허용목록 5키만 유지하고 광고비(spendKrw) 및 메타데이터 제외", () => {
    const raw = {
      slug: "event-2026",
      headline: "헤드라인",
      subheadline: "서브헤드라인",
      referralCode: "CWREF01",
      utmCampaign: "utm_c",
      spendKrw: 5000000,
      enabled: true,
      name: "내부캠페인명",
    };
    const pub = toPublicCampaign(raw);
    expect(pub).toEqual({
      slug: "event-2026",
      headline: "헤드라인",
      subheadline: "서브헤드라인",
      referralCode: "CWREF01",
      utmCampaign: "utm_c",
    });
    expect(Object.keys(pub!).sort()).toEqual(["headline", "referralCode", "slug", "subheadline", "utmCampaign"].sort());
    expect(toPublicCampaign(null)).toBeNull();
    expect(toPublicCampaign(undefined)).toBeNull();
  });

  it("clampPublicContent: 150건 입력 시 최대 100건만 반환", () => {
    const items = Array.from({ length: 150 }, (_, i) => ({ id: i }));
    const clamped = clampPublicContent(items, 100);
    expect(clamped.length).toBe(100);
    expect(clamped[0].id).toBe(0);
    expect(clamped[99].id).toBe(99);
  });
});
