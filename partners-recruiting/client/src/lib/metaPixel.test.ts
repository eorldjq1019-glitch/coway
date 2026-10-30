// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { metaPageView, metaLead, _resetMetaPixelState } from "./metaPixel";
import { gaPageView, gaLead } from "./ga4";

describe("Meta Pixel unit tests (partners metaPixel.ts)", () => {
  let originalFbq: unknown;
  let originalGtag: unknown;

  beforeEach(() => {
    _resetMetaPixelState();
    originalFbq = (window as unknown as { fbq?: unknown }).fbq;
    originalGtag = (window as unknown as { gtag?: unknown }).gtag;
    (window as unknown as { fbq: unknown }).fbq = vi.fn();
    (window as unknown as { gtag: unknown }).gtag = vi.fn();
  });

  afterEach(() => {
    (window as unknown as { fbq?: unknown }).fbq = originalFbq;
    (window as unknown as { gtag?: unknown }).gtag = originalGtag;
    vi.restoreAllMocks();
  });

  it("(a) window.fbq 없음 -> metaPageView·metaLead 가 던지지 않는다", () => {
    delete (window as unknown as { fbq?: unknown }).fbq;
    expect(() => metaPageView()).not.toThrow();
    expect(() => metaLead()).not.toThrow();
  });

  it("(b) metaPageView 첫 호출은 fbq 를 부르지 않고(초기화 파일이 이미 PageView 를 보냄) 두 번째부터 fbq('track','PageView')", () => {
    const mockFbq = vi.fn();
    (window as unknown as { fbq: unknown }).fbq = mockFbq;

    // First call (app mount / initial page view) -> skipped
    metaPageView();
    expect(mockFbq).toHaveBeenCalledTimes(0);

    // Second call (subsequent navigation) -> tracked
    metaPageView();
    expect(mockFbq).toHaveBeenCalledTimes(1);
    expect(mockFbq).toHaveBeenCalledWith("track", "PageView");

    // Third call
    metaPageView();
    expect(mockFbq).toHaveBeenCalledTimes(2);
    expect(mockFbq).toHaveBeenLastCalledWith("track", "PageView");
  });

  it("(c) metaLead -> fbq('track','Lead') 정확히 한 번, 두 번째 인자 없음", () => {
    const mockFbq = vi.fn();
    (window as unknown as { fbq: unknown }).fbq = mockFbq;

    metaLead();
    expect(mockFbq).toHaveBeenCalledTimes(1);
    expect(mockFbq).toHaveBeenCalledWith("track", "Lead");
    expect(mockFbq.mock.calls[0].length).toBe(2);
  });

  it("(d) gaLead() 호출 시 metaLead 도 불린다, gaPageView 호출 시 metaPageView 도 불린다", () => {
    const mockFbq = vi.fn();
    (window as unknown as { fbq: unknown }).fbq = mockFbq;

    // First gaPageView call skips fbq PageView
    gaPageView("/test1");
    expect(mockFbq).toHaveBeenCalledTimes(0);

    // Second gaPageView call sends fbq PageView
    gaPageView("/test2");
    expect(mockFbq).toHaveBeenCalledWith("track", "PageView");

    // Calling gaLead
    gaLead();
    expect(mockFbq).toHaveBeenCalledWith("track", "Lead");
  });
});
