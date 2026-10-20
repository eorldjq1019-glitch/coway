import { describe, expect, it, vi, beforeEach } from "vitest";

const mockCreateConsultationActivity = vi.fn();
const mockCaptureServerError = vi.fn();

vi.mock("./crm.js", () => ({
  createConsultationActivity: (...args: any[]) => mockCreateConsultationActivity(...args),
}));

vi.mock("../_core/monitoring.js", () => ({
  captureServerError: (...args: any[]) => mockCaptureServerError(...args),
}));

import { recordReapplyActivity } from "./reapplyActivity.js";

describe("recordReapplyActivity 단위 테스트 (DUP2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("(a) 객체 source + path + 품목 2개 + 마케팅 동의 → type 'reapplied' 1회, body 에 path·'품목 2개'·'광고 수신 동의'", async () => {
    mockCreateConsultationActivity.mockResolvedValueOnce(undefined);
    const input = {
      name: "홍길동",
      phone: "01012345678",
      source: { path: "/product/coway-icon-water" },
      planJson: { productIds: ["p-101", "p-102"] },
      marketingConsent: true,
      referralCode: "REF-001",
    };

    await recordReapplyActivity("lead-123", input);

    expect(mockCreateConsultationActivity).toHaveBeenCalledTimes(1);
    const callArg = mockCreateConsultationActivity.mock.calls[0][0];
    expect(callArg.type).toBe("reapplied");
    expect(callArg.consultationId).toBe("lead-123");
    expect(callArg.channel).toBe("internal");
    expect(callArg.body).toContain("/product/coway-icon-water");
    expect(callArg.body).toContain("품목 2개");
    expect(callArg.body).toContain("광고 수신 동의");
    expect(callArg.metadataJson.productIds).toEqual(["p-101", "p-102"]);
    expect(callArg.metadataJson.marketingConsent).toBe(true);
    expect(callArg.metadataJson.hasReferralCode).toBe(true);
  });

  it("(b) 랜딩 표식 있는 promo source → body 에 '랜딩 <slug>'", async () => {
    mockCreateConsultationActivity.mockResolvedValueOnce(undefined);
    const input = {
      source: {
        channel: "promo",
        landing: "/p/summer-sale",
        landingSlug: "summer-sale",
        utm_source: "instagram",
      },
      planJson: { productIds: [] },
      marketingConsent: false,
    };

    await recordReapplyActivity("lead-456", input);

    expect(mockCreateConsultationActivity).toHaveBeenCalledTimes(1);
    const callArg = mockCreateConsultationActivity.mock.calls[0][0];
    expect(callArg.type).toBe("reapplied");
    expect(callArg.body).toContain("랜딩 summer-sale");
    expect(callArg.body).toContain("품목 0개");
    expect(callArg.body).not.toContain("광고 수신 동의");
    expect(callArg.metadataJson.utm).toEqual(expect.objectContaining({ utm_source: "instagram" }));
  });

  it("(b-2) 2차: 슬러그 없는 /promo source → body 에 '랜딩 /promo', metadata.utm.utm_source 'ig'", async () => {
    mockCreateConsultationActivity.mockResolvedValueOnce(undefined);
    const input = {
      source: {
        channel: "promo",
        landing: "/promo",
        utm_source: "ig",
      },
    };

    await recordReapplyActivity("lead-promo-root", input);

    expect(mockCreateConsultationActivity).toHaveBeenCalledTimes(1);
    const callArg = mockCreateConsultationActivity.mock.calls[0][0];
    expect(callArg.type).toBe("reapplied");
    expect(callArg.body).toContain("랜딩 /promo");
    expect(callArg.metadataJson.utm?.utm_source).toBe("ig");
  });

  it("(c) 문자열 source → body 에 해당 문자열 표기", async () => {
    mockCreateConsultationActivity.mockResolvedValueOnce(undefined);
    const input = {
      source: "partner_application",
      planJson: { productIds: ["prod-single"] },
    };

    await recordReapplyActivity("lead-789", input);

    expect(mockCreateConsultationActivity).toHaveBeenCalledTimes(1);
    const callArg = mockCreateConsultationActivity.mock.calls[0][0];
    expect(callArg.type).toBe("reapplied");
    expect(callArg.body).toContain("출처: partner_application");
    expect(callArg.body).toContain("품목 1개");
  });

  it("(d) createConsultationActivity 가 throw 해도 recordReapplyActivity 는 resolve", async () => {
    mockCreateConsultationActivity.mockRejectedValueOnce(new Error("Firestore connection failure"));
    const input = { source: "store" };

    await expect(recordReapplyActivity("lead-err", input)).resolves.not.toThrow();
    expect(mockCaptureServerError).toHaveBeenCalledTimes(1);
  });

  it("(e) body·metadata 에 input.name·input.phone 값이 문자열로 포함되지 않음", async () => {
    mockCreateConsultationActivity.mockResolvedValueOnce(undefined);
    const name = "비밀고객";
    const phone = "01099998888";
    const input = {
      name,
      phone,
      source: { path: "/promo" },
      marketingConsent: true,
    };

    await recordReapplyActivity("lead-sec", input);

    expect(mockCreateConsultationActivity).toHaveBeenCalledTimes(1);
    const callArg = mockCreateConsultationActivity.mock.calls[0][0];
    expect(callArg.body).not.toContain(name);
    expect(callArg.body).not.toContain(phone);

    const serializedMeta = JSON.stringify(callArg.metadataJson);
    expect(serializedMeta).not.toContain(name);
    expect(serializedMeta).not.toContain(phone);
  });
});
