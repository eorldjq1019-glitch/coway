// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { gaEvent, gaPageView, gaLead, gaCtaClick, GA_MEASUREMENT_ID } from "./ga4";

describe("GA4 helper unit tests (partners ga4.ts)", () => {
  let originalGtag: unknown;

  beforeEach(() => {
    originalGtag = (window as unknown as { gtag?: unknown }).gtag;
    (window as unknown as { gtag: unknown }).gtag = vi.fn();
  });

  afterEach(() => {
    (window as unknown as { gtag?: unknown }).gtag = originalGtag;
    vi.restoreAllMocks();
  });

  it("1. gtag 없으면 예외 없이 무시한다", () => {
    delete (window as unknown as { gtag?: unknown }).gtag;
    expect(() => gaEvent("test_event", { foo: "bar" })).not.toThrow();
    expect(() => gaPageView("/customer?token=abc#x")).not.toThrow();
    expect(() => gaLead()).not.toThrow();
    expect(() => gaCtaClick("hero")).not.toThrow();
  });

  it("2. PII 키가 파라미터에 포함되면 gtag 호출을 0회로 버린다", () => {
    const mockGtag = vi.fn();
    (window as unknown as { gtag: unknown }).gtag = mockGtag;

    gaEvent("test_pii_1", { phone: "010-1234-5678" });
    gaEvent("test_pii_2", { name: "홍길동" });
    gaEvent("test_pii_3", { referralCode: "REF-123" });
    gaEvent("test_pii_4", { code: "SECRET123" });
    gaEvent("test_pii_5", { token: "tok_xyz" });
    gaEvent("test_pii_6", { customerName: "테스트" });
    gaEvent("test_pii_7", { email: "user@example.com" });

    expect(mockGtag).toHaveBeenCalledTimes(0);
  });

  it("3. 정상 파라미터는 문자열 100자 자름 및 string/number/boolean만 전송한다", () => {
    const mockGtag = vi.fn();
    (window as unknown as { gtag: unknown }).gtag = mockGtag;

    const longStr = "a".repeat(150);
    gaEvent("custom_evt", {
      validStr: longStr,
      validNum: 42,
      validBool: true,
      invalidFn: () => {},
      invalidObj: { nested: 1 },
    });

    expect(mockGtag).toHaveBeenCalledTimes(1);
    expect(mockGtag).toHaveBeenCalledWith("event", "custom_evt", {
      validStr: "a".repeat(100),
      validNum: 42,
      validBool: true,
    });
  });

  it("4. gaPageView: 토큰 및 쿼리/해시가 제거되어 전송된다", () => {
    const mockGtag = vi.fn();
    (window as unknown as { gtag: unknown }).gtag = mockGtag;

    gaPageView("/customer?token=abc#x");
    expect(mockGtag).toHaveBeenCalledTimes(1);
    const firstCall = mockGtag.mock.calls[0];
    expect(firstCall?.[0]).toBe("event");
    expect(firstCall?.[1]).toBe("page_view");
    const params = firstCall?.[2] as { page_path?: string; page_location?: string } | undefined;
    expect(params?.page_path).toBe("/customer");
    expect(params?.page_location).not.toContain("token=abc");
    expect(params?.page_location).not.toContain("#x");
  });

  it("5. gaLead: generate_lead 1회 전송 (값 파라미터 없음)", () => {
    const mockGtag = vi.fn();
    (window as unknown as { gtag: unknown }).gtag = mockGtag;

    gaLead();
    expect(mockGtag).toHaveBeenCalledTimes(1);
    expect(mockGtag).toHaveBeenCalledWith("event", "generate_lead");
  });

  it("6. gaCtaClick: cta_click 이벤트 및 location 파라미터 전송", () => {
    const mockGtag = vi.fn();
    (window as unknown as { gtag: unknown }).gtag = mockGtag;

    gaCtaClick("hero");
    expect(mockGtag).toHaveBeenCalledTimes(1);
    expect(mockGtag).toHaveBeenCalledWith("event", "cta_click", {
      location: "hero",
    });
  });

  it("7. 측정 ID 상수 검증", () => {
    expect(GA_MEASUREMENT_ID).toBe("G-YHK3C9JT0Y");
  });
});
