import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getAttribution, verifyPendingReferral } from "./attribution";

const ATTRIBUTION_KEY = "coway-partners-attribution";

describe("attribution", () => {
  let storageMap: Map<string, string>;
  let mockLocalStorage: {
    getItem: (key: string) => string | null;
    setItem: (key: string, val: string) => void;
    removeItem: (key: string) => void;
  };

  function setLocationSearch(search: string) {
    vi.stubGlobal("window", { location: { search } });
  }

  beforeEach(() => {
    storageMap = new Map<string, string>();
    mockLocalStorage = {
      getItem: (key: string) => storageMap.get(key) ?? null,
      setItem: (key: string, val: string) => {
        storageMap.set(key, val);
      },
      removeItem: (key: string) => {
        storageMap.delete(key);
      },
    };
    vi.stubGlobal("localStorage", mockLocalStorage);
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  // (a) ?ref=abc -> referralCode: "ABC", localStorage에 pendingRef와 savedAt(number) 있고, 반환 객체에는 savedAt 없음
  it("(a) ?ref=abc는 대문자로 정규화되고 pendingRef로 저장되며 savedAt은 저장값에만 존재한다", () => {
    setLocationSearch("?ref=abc");
    const result = getAttribution();
    expect(result.referralCode).toBe("ABC");
    expect("savedAt" in result).toBe(false);
    const raw = storageMap.get(ATTRIBUTION_KEY);
    expect(raw).toBeDefined();
    const stored = raw ? (JSON.parse(raw) as { pendingRef?: string; savedAt?: number }) : null;
    expect(stored?.pendingRef).toBe("ABC");
    expect(typeof stored?.savedAt).toBe("number");
  });

  // (b) 검증 후 고정된 상태에서는 29일 뒤 새 ref로 호출해도 first-touch가 유지되고 savedAt은 불변이다
  it("(b) 29일 뒤 새 ref로 호출해도 first-touch가 유지되고 savedAt은 불변이다", async () => {
    setLocationSearch("?ref=abc");
    getAttribution();
    await verifyPendingReferral(async () => "valid");
    const initialRaw = storageMap.get(ATTRIBUTION_KEY);
    const initialSavedAt = initialRaw
      ? (JSON.parse(initialRaw) as { savedAt?: number }).savedAt
      : undefined;

    vi.advanceTimersByTime(29 * 24 * 3600 * 1000);
    setLocationSearch("?ref=xyz");
    const result = getAttribution();
    expect(result.referralCode).toBe("ABC");
    const stored = JSON.parse(storageMap.get(ATTRIBUTION_KEY) ?? "{}") as {
      referralCode?: string;
      savedAt?: number;
    };
    expect(stored.referralCode).toBe("ABC");
    expect(stored.savedAt).toBe(initialSavedAt);
  });

  // (c) (a) 직후, 31일 뒤 ?ref=xyz로 호출 -> 옛 값 폐기, "XYZ"로 새로 저장
  it("(c) 31일 뒤 새 ref로 호출하면 옛 값 폐기 후 새 코드로 갱신된다", () => {
    setLocationSearch("?ref=abc");
    getAttribution();
    vi.advanceTimersByTime(31 * 24 * 3600 * 1000);
    const expectedTime = Date.now();
    setLocationSearch("?ref=xyz");
    const result = getAttribution();
    expect(result.referralCode).toBe("XYZ");
    const stored = JSON.parse(storageMap.get(ATTRIBUTION_KEY) ?? "{}") as {
      pendingRef?: string;
      savedAt?: number;
    };
    expect(stored.pendingRef).toBe("XYZ");
    expect(stored.savedAt).toBe(expectedTime);
  });

  // (d) 저장(ABC) 상태에서 ?utm_source=fb만 방문 -> referralCode: "ABC" 유지 + utmSource: "fb"
  it("(d) 코드가 저장된 상태에서 utm만 있는 방문은 코드를 유지하고 utm을 병합한다", () => {
    setLocationSearch("?ref=ABC");
    getAttribution();
    setLocationSearch("?utm_source=fb");
    const result = getAttribution();
    expect(result.referralCode).toBe("ABC");
    expect(result.utmSource).toBe("fb");
  });

  // (e) UTM last-touch 병합
  it("(e) UTM은 last-touch로 병합되어 새 값만 덮어쓰고 기존 utm은 유지된다", () => {
    storageMap.set(
      ATTRIBUTION_KEY,
      JSON.stringify({ utmSource: "a", utmMedium: "m", savedAt: Date.now() })
    );
    setLocationSearch("?utm_source=b");
    const result = getAttribution();
    expect(result.utmSource).toBe("b");
    expect(result.utmMedium).toBe("m");
  });

  it("(f) utm_content 를 읽어 반환하고 저장한다", () => {
    setLocationSearch("?utm_source=meta&utm_campaign=spring&utm_content=video_a");
    const result = getAttribution();
    expect(result.utmContent).toBe("video_a");
    expect(JSON.parse(storageMap.get(ATTRIBUTION_KEY)!).utmContent).toBe("video_a");
    setLocationSearch("");
    const result2 = getAttribution();
    expect(result2.utmContent).toBe("video_a");
  });

  it("(g) 120자 넘는 utm_content 는 버린다", () => {
    setLocationSearch("?utm_content=" + "a".repeat(121));
    const result = getAttribution();
    expect(result.utmContent).toBeUndefined();
  });

  // (f) savedAt 없는 옛 저장값 폐기
  it("(f) savedAt이 없는 옛 저장값은 폐기되고 빈 URL이면 undefined 반환", () => {
    storageMap.set(ATTRIBUTION_KEY, JSON.stringify({ referralCode: "OLD" }));
    setLocationSearch("");
    const result = getAttribution();
    expect(result.referralCode).toBeUndefined();
    expect(storageMap.has(ATTRIBUTION_KEY)).toBe(false);
  });

  // (g) 깨진 JSON 저장값 안전
  it("(g) 깨진 JSON 저장값이어도 예외 없이 URL 값만으로 반환한다", () => {
    storageMap.set(ATTRIBUTION_KEY, "{not json");
    setLocationSearch("?ref=safe");
    const result = getAttribution();
    expect(result.referralCode).toBe("SAFE");
  });

  // (h) localStorage.setItem throw 안전
  it("(h) localStorage.setItem이 throw해도 예외 없이 값을 반환한다", () => {
    vi.stubGlobal("localStorage", {
      ...mockLocalStorage,
      setItem: () => {
        throw new Error("Quota exceeded");
      },
    });
    setLocationSearch("?ref=test");
    expect(() => {
      const result = getAttribution();
      expect(result.referralCode).toBe("TEST");
    }).not.toThrow();
  });

  // (i) localStorage.getItem throw 안전
  it("(i) localStorage.getItem이 throw해도 예외 없이 값을 반환한다", () => {
    vi.stubGlobal("localStorage", {
      ...mockLocalStorage,
      getItem: () => {
        throw new Error("Access denied");
      },
    });
    setLocationSearch("?ref=test");
    expect(() => {
      const result = getAttribution();
      expect(result.referralCode).toBe("TEST");
    }).not.toThrow();
  });

  // (j) 30일 경계: 정확히 30일 경과 폐기, 1ms 짧으면 유지
  it("(j) 정확히 30일 경과 시 폐기되고 1ms 짧으면 유지된다", () => {
    const THIRTY_DAYS_MS = 30 * 24 * 3600 * 1000;
    const t0 = Date.now();
    storageMap.set(
      ATTRIBUTION_KEY,
      JSON.stringify({ referralCode: "BOUNDARY", savedAt: t0 })
    );
    vi.setSystemTime(new Date(t0 + THIRTY_DAYS_MS - 1));
    setLocationSearch("");
    const keepResult = getAttribution();
    expect(keepResult.referralCode).toBe("BOUNDARY");

    storageMap.set(
      ATTRIBUTION_KEY,
      JSON.stringify({ referralCode: "EXPIRED", savedAt: t0 })
    );
    vi.setSystemTime(new Date(t0 + THIRTY_DAYS_MS));
    setLocationSearch("");
    const expiredResult = getAttribution();
    expect(expiredResult.referralCode).toBeUndefined();
    expect(storageMap.has(ATTRIBUTION_KEY)).toBe(false);
  });
});
