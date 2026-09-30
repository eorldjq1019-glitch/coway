import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getAttribution } from "./attribution";

const ATTRIBUTION_KEY = "coway-partners-attribution";

describe("attribution hardening", () => {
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

  it("(k) 저장값이 문자열 null이면 예외 없이 URL 값만으로 반환한다", () => {
    storageMap.set(ATTRIBUTION_KEY, "null");
    setLocationSearch("");
    const result = getAttribution();
    expect(result.referralCode).toBeUndefined();
    expect(storageMap.has(ATTRIBUTION_KEY)).toBe(false);
  });

  it("(l) 저장값에 숫자인 referralCode가 들어있으면 referralCode는 undefined이다", () => {
    storageMap.set(
      ATTRIBUTION_KEY,
      JSON.stringify({ referralCode: 123, savedAt: Date.now() })
    );
    setLocationSearch("");
    const result = getAttribution();
    expect(result.referralCode).toBeUndefined();
  });

  it("(m) 형식이 틀린 URL ref는 무시되고 이후 유효한 ref가 정상 저장된다", () => {
    setLocationSearch("?ref=a%2Fb");
    const res1 = getAttribution();
    expect(res1.referralCode).toBeUndefined();
    expect(storageMap.has(ATTRIBUTION_KEY)).toBe(false);

    setLocationSearch(`?ref=${"X".repeat(40)}`);
    const res2 = getAttribution();
    expect(res2.referralCode).toBeUndefined();
    expect(storageMap.has(ATTRIBUTION_KEY)).toBe(false);

    setLocationSearch("?ref=abc");
    const res3 = getAttribution();
    expect(res3.referralCode).toBe("ABC");
    const stored = JSON.parse(storageMap.get(ATTRIBUTION_KEY) ?? "{}");
    expect(stored.referralCode).toBe("ABC");
  });

  it("(n) 만료된 저장값에 removeItem이 throw해도 예외 없이 반환한다", () => {
    const expiredAt = Date.now() - 31 * 24 * 3600 * 1000;
    storageMap.set(
      ATTRIBUTION_KEY,
      JSON.stringify({ referralCode: "OLD", savedAt: expiredAt })
    );
    vi.stubGlobal("localStorage", {
      ...mockLocalStorage,
      removeItem: () => {
        throw new Error("Disk read-only");
      },
    });
    setLocationSearch("");
    expect(() => {
      const res = getAttribution();
      expect(res.referralCode).toBeUndefined();
    }).not.toThrow();
  });

  it("(o) 깨진 JSON이 저장돼 있고 URL이 비어 있으면 키가 삭제된다", () => {
    storageMap.set(ATTRIBUTION_KEY, "{not json");
    setLocationSearch("");
    const result = getAttribution();
    expect(result.referralCode).toBeUndefined();
    expect(storageMap.has(ATTRIBUTION_KEY)).toBe(false);
  });

  it("(p) UTM 방문이 발생해도 최초 코드의 savedAt은 밀리지 않는다", () => {
    setLocationSearch("?ref=abc");
    getAttribution();
    const rawBefore = storageMap.get(ATTRIBUTION_KEY);
    const initialSavedAt = JSON.parse(rawBefore ?? "{}").savedAt;

    vi.advanceTimersByTime(10 * 24 * 3600 * 1000);
    setLocationSearch("?utm_source=fb");
    const result = getAttribution();
    expect(result.referralCode).toBe("ABC");
    expect(result.utmSource).toBe("fb");

    const rawAfter = storageMap.get(ATTRIBUTION_KEY);
    const storedAfter = JSON.parse(rawAfter ?? "{}");
    expect(storedAfter.referralCode).toBe("ABC");
    expect(storedAfter.savedAt).toBe(initialSavedAt);
  });

  it("(q) 미래 savedAt이 든 저장값은 폐기되고 키가 삭제된다", () => {
    const futureTime = Date.now() + 24 * 3600 * 1000;
    storageMap.set(
      ATTRIBUTION_KEY,
      JSON.stringify({ referralCode: "FUTURE", savedAt: futureTime })
    );
    setLocationSearch("");
    const result = getAttribution();
    expect(result.referralCode).toBeUndefined();
    expect(storageMap.has(ATTRIBUTION_KEY)).toBe(false);
  });

  it("(r) window가 없을 때 getAttribution()은 빈 객체를 반환한다", () => {
    vi.stubGlobal("window", undefined);
    const result = getAttribution();
    expect(result).toEqual({});
  });
});
