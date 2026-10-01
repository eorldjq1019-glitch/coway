import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getAttribution, isReferralVerified, verifyPendingReferral } from "./attribution";

const ATTRIBUTION_KEY = "coway-partners-attribution";

describe("attribution hardening", () => {
  let storageMap: Map<string, string>;
  let sessionMap: Map<string, string>;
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
    sessionMap = new Map<string, string>();
    mockLocalStorage = {
      getItem: (key: string) => storageMap.get(key) ?? null,
      setItem: (key: string, val: string) => { storageMap.set(key, val); },
      removeItem: (key: string) => { storageMap.delete(key); },
    };
    vi.stubGlobal("localStorage", mockLocalStorage);
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => sessionMap.get(key) ?? null,
      setItem: (key: string, val: string) => { sessionMap.set(key, val); },
      removeItem: (key: string) => { sessionMap.delete(key); },
    });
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
    storageMap.set(ATTRIBUTION_KEY, JSON.stringify({ referralCode: 123, savedAt: Date.now() }));
    setLocationSearch("");
    const result = getAttribution();
    expect(result.referralCode).toBeUndefined();
  });

  it("(m) 형식이 틀린 URL ref는 무시되고 이후 유효한 ref가 정상 저장된다", () => {
    setLocationSearch("?ref=a%2Fb");
    expect(getAttribution().referralCode).toBeUndefined();
    setLocationSearch(`?ref=${"X".repeat(40)}`);
    expect(getAttribution().referralCode).toBeUndefined();
    setLocationSearch("?ref=abc");
    const res3 = getAttribution();
    expect(res3.referralCode).toBe("ABC");
    const stored = JSON.parse(storageMap.get(ATTRIBUTION_KEY) ?? "{}");
    expect(stored.pendingRef).toBe("ABC");
  });

  it("(n) 만료된 저장값에 removeItem이 throw해도 예외 없이 반환한다", () => {
    const expiredAt = Date.now() - 31 * 24 * 3600 * 1000;
    storageMap.set(ATTRIBUTION_KEY, JSON.stringify({ referralCode: "OLD", savedAt: expiredAt }));
    vi.stubGlobal("localStorage", { ...mockLocalStorage, removeItem: () => { throw new Error("Disk read-only"); } });
    setLocationSearch("");
    expect(() => { expect(getAttribution().referralCode).toBeUndefined(); }).not.toThrow();
  });

  it("(o) 깨진 JSON이 저장돼 있고 URL이 비어 있으면 키가 삭제된다", () => {
    storageMap.set(ATTRIBUTION_KEY, "{not json");
    setLocationSearch("");
    expect(getAttribution().referralCode).toBeUndefined();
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
    const storedAfter = JSON.parse(storageMap.get(ATTRIBUTION_KEY) ?? "{}");
    expect(storedAfter.pendingRef).toBe("ABC");
    expect(storedAfter.savedAt).toBe(initialSavedAt);
  });

  it("(q) 미래 savedAt이 든 저장값은 폐기되고 키가 삭제된다", () => {
    storageMap.set(ATTRIBUTION_KEY, JSON.stringify({ referralCode: "FUTURE", savedAt: Date.now() + 24 * 3600 * 1000 }));
    setLocationSearch("");
    expect(getAttribution().referralCode).toBeUndefined();
    expect(storageMap.has(ATTRIBUTION_KEY)).toBe(false);
  });

  it("(r) window가 없을 때 getAttribution()은 빈 객체를 반환한다", () => {
    vi.stubGlobal("window", undefined);
    expect(getAttribution()).toEqual({});
  });

  it("(s) 오타 코드 -> invalid -> 후보 삭제/음성 캐시 -> 정상 코드 -> valid -> 고정 후 타 코드 무시", async () => {
    setLocationSearch("?ref=TYPO123");
    expect(getAttribution().referralCode).toBe("TYPO123");
    const v1 = await verifyPendingReferral(async () => "invalid");
    expect(v1).toBe("invalid");
    expect(storageMap.has(ATTRIBUTION_KEY)).toBe(false);

    setLocationSearch("?ref=VALID99");
    expect(getAttribution().referralCode).toBe("VALID99");
    const v2 = await verifyPendingReferral(async () => "valid");
    expect(v2).toBe("valid");
    const stored = JSON.parse(storageMap.get(ATTRIBUTION_KEY) ?? "{}");
    expect(stored.referralCode).toBe("VALID99");
    expect(stored.pendingRef).toBeUndefined();

    setLocationSearch("?ref=OTHER");
    expect(getAttribution().referralCode).toBe("VALID99");
  });

  it("(t) 같은 세션에서 음성 캐시된 오타 링크로 다시 들어와도 후보가 되지 않음", async () => {
    setLocationSearch("?ref=TYPO123");
    getAttribution();
    await verifyPendingReferral(async () => "invalid");

    setLocationSearch("?ref=TYPO123");
    expect(getAttribution().referralCode).toBeUndefined();
    expect(storageMap.has(ATTRIBUTION_KEY)).toBe(false);
  });

  it("(u) unknown 이면 후보 유지·고정 안 됨, 다음 호출에서 재시도", async () => {
    setLocationSearch("?ref=NETFAIL");
    getAttribution();
    const v1 = await verifyPendingReferral(async () => "unknown");
    expect(v1).toBe("unknown");
    const stored1 = JSON.parse(storageMap.get(ATTRIBUTION_KEY) ?? "{}");
    expect(stored1.pendingRef).toBe("NETFAIL");
    expect(stored1.referralCode).toBeUndefined();

    const v2 = await verifyPendingReferral(async () => "valid");
    expect(v2).toBe("valid");
    const stored2 = JSON.parse(storageMap.get(ATTRIBUTION_KEY) ?? "{}");
    expect(stored2.referralCode).toBe("NETFAIL");
  });

  it("(v) 고정 코드가 있으면 verifyPendingReferral 은 'none'", async () => {
    storageMap.set(ATTRIBUTION_KEY, JSON.stringify({ referralCode: "FIXED", savedAt: Date.now() }));
    const v = await verifyPendingReferral(async () => "valid");
    expect(v).toBe("none");
  });

  it("(w) isReferralVerified() 는 고정 전 false·고정 후 true·30일 만료 후 false", async () => {
    setLocationSearch("?ref=CHECK");
    getAttribution();
    expect(isReferralVerified()).toBe(false);
    await verifyPendingReferral(async () => "valid");
    expect(isReferralVerified()).toBe(true);
    vi.advanceTimersByTime(31 * 24 * 3600 * 1000);
    expect(isReferralVerified()).toBe(false);
  });

  it("(x) 만료된 저장값은 기존처럼 지워진다", () => {
    const expiredAt = Date.now() - 31 * 24 * 3600 * 1000;
    storageMap.set(ATTRIBUTION_KEY, JSON.stringify({ pendingRef: "EXP", savedAt: expiredAt }));
    setLocationSearch("");
    const res = getAttribution();
    expect(res.referralCode).toBeUndefined();
    expect(storageMap.has(ATTRIBUTION_KEY)).toBe(false);
  });
});
