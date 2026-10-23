// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { gaEvent, gaLead, gaContactClick, gaPageView, GA_MEASUREMENT_ID } from "./ga4";

describe("GA4 helper unit tests (ga4.ts)", () => {
  let originalGtag: any;

  beforeEach(() => {
    originalGtag = (window as any).gtag;
    (window as any).gtag = vi.fn();
    sessionStorage.clear();
  });

  afterEach(() => {
    (window as any).gtag = originalGtag;
    vi.restoreAllMocks();
  });

  it("1. gtag 없으면 예외 없이 무시한다", () => {
    delete (window as any).gtag;
    expect(() => gaEvent("test_event", { foo: "bar" })).not.toThrow();
    expect(() => gaLead("lead_123", "test_source")).not.toThrow();
    expect(() => gaContactClick("phone", "header")).not.toThrow();
    expect(() => gaPageView("/home")).not.toThrow();
  });

  it("2. PII 키가 파라미터에 포함되면 gtag 호출을 0회로 버린다", () => {
    const mockGtag = vi.fn();
    (window as any).gtag = mockGtag;

    gaEvent("test_pii_1", { phone: "010-1234-5678" });
    gaEvent("test_pii_2", { name: "홍길동" });
    gaEvent("test_pii_3", { email: "user@example.com" });
    gaEvent("test_pii_4", { customerName: "테스트" });

    expect(mockGtag).toHaveBeenCalledTimes(0);
  });

  it("3. 정상 파라미터는 문자열 100자 자름 및 string/number/boolean만 전송한다", () => {
    const mockGtag = vi.fn();
    (window as any).gtag = mockGtag;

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

  it("4. gaLead: 같은 상담 id로 두 번 호출하면 1회만 전송한다", () => {
    const mockGtag = vi.fn();
    (window as any).gtag = mockGtag;

    gaLead("consult_001", "store_modal");
    gaLead("consult_001", "store_modal");

    expect(mockGtag).toHaveBeenCalledTimes(1);
    expect(mockGtag).toHaveBeenCalledWith("event", "generate_lead", {
      source: "store_modal",
    });
  });

  it("5. gaLead: 빈 id, isDuplicate 응답, consultation-ok(허니팟)는 전송하지 않는다", () => {
    const mockGtag = vi.fn();
    (window as any).gtag = mockGtag;

    gaLead("", "quick_consult");
    gaLead("   ", "quick_consult");
    gaLead("consultation-ok", "quick_consult");

    expect(mockGtag).toHaveBeenCalledTimes(0);
  });

  it("6. gaLead: sessionStorage.setItem이 SecurityError를 던져도 예외 없이 1회 전송한다", () => {
    const mockGtag = vi.fn();
    (window as any).gtag = mockGtag;

    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    });

    expect(() => gaLead("consult_sec_err", "safe_source")).not.toThrow();
    expect(mockGtag).toHaveBeenCalledTimes(1);
    expect(mockGtag).toHaveBeenCalledWith("event", "generate_lead", {
      source: "safe_source",
    });
  });

  it("7. gaContactClick: phone 및 kakao 클릭 이벤트를 정확한 위치와 전송한다", () => {
    const mockGtag = vi.fn();
    (window as any).gtag = mockGtag;

    gaContactClick("phone", "store_header");
    gaContactClick("kakao", "floating_banner");

    expect(mockGtag).toHaveBeenCalledTimes(2);
    expect(mockGtag).toHaveBeenNthCalledWith(1, "event", "contact_click", {
      method: "phone",
      location: "store_header",
    });
    expect(mockGtag).toHaveBeenNthCalledWith(2, "event", "contact_click", {
      method: "kakao",
      location: "floating_banner",
    });
  });

  it("8. gaPageView: 토큰 및 쿼리/해시가 마스킹/제거되어 전송된다", () => {
    const mockGtag = vi.fn();
    (window as any).gtag = mockGtag;

    gaPageView("/confirm/abc123token?phone=01012345678#x");
    expect(mockGtag).toHaveBeenCalledTimes(1);
    const firstCall = mockGtag.mock.calls[0];
    expect(firstCall[0]).toBe("event");
    expect(firstCall[1]).toBe("page_view");
    expect(firstCall[2].page_path).toBe("/confirm/:token");
    expect(firstCall[2].page_location).not.toContain("abc123token");
    expect(firstCall[2].page_location).not.toContain("01012345678");
    expect(firstCall[2].page_location).not.toContain("#x");

    mockGtag.mockClear();
    gaPageView("/my-consultation/xyz789");
    expect(mockGtag).toHaveBeenCalledTimes(1);
    const secondCall = mockGtag.mock.calls[0];
    expect(secondCall[2].page_path).toBe("/my-consultation/:token");
    expect(secondCall[2].page_location).not.toContain("xyz789");
  });

  it("9. 측정 ID 상수 검증", () => {
    expect(GA_MEASUREMENT_ID).toBe("G-YHK3C9JT0Y");
  });

  it("10. 상담 접수 콜백 조건 검증: 실패 시 0회, 중복/허니팟 응답 시 0회", () => {
    const mockGtag = vi.fn();
    (window as any).gtag = mockGtag;

    const handleSuccess = (res: { id: string; isDuplicate?: boolean }, websiteVal?: string) => {
      if (res && res.isDuplicate !== true && res.id && res.id !== "consultation-ok" && !websiteVal) {
        gaLead(res.id, "test_caller");
      }
    };

    // 성공 전 에러 발생 시: handleSuccess 미호출
    expect(mockGtag).toHaveBeenCalledTimes(0);

    // 중복 응답 시 ({ id: "", isDuplicate: true } 또는 { id: "c1", isDuplicate: true })
    handleSuccess({ id: "", isDuplicate: true });
    handleSuccess({ id: "c_dup", isDuplicate: true });
    expect(mockGtag).toHaveBeenCalledTimes(0);

    // 허니팟 응답 시 ({ id: "consultation-ok" })
    handleSuccess({ id: "consultation-ok" });
    expect(mockGtag).toHaveBeenCalledTimes(0);

    // 허니팟 website 입력값이 채워져 있는 경우
    handleSuccess({ id: "c_bot" }, "http://spam.com");
    expect(mockGtag).toHaveBeenCalledTimes(0);

    // 정상 성공 시 1회 전송
    handleSuccess({ id: "c_real_1" });
    expect(mockGtag).toHaveBeenCalledTimes(1);
  });
});
