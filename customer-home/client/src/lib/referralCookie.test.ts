import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import {
  setReferralCode,
  getReferralCode,
  clearReferralCode,
  initReferralTracking,
  REFERRAL_COOKIE_NAME,
  REFERRAL_STORAGE_KEY,
} from "./referralCookie";

describe("30일 추천인 쿠키 귀속 및 스토리지 통합 테스트 (F/R28)", () => {
  let cookieStore = "";
  const sessionMap = new Map<string, string>();
  const localMap = new Map<string, string>();

  beforeEach(() => {
    cookieStore = "";
    sessionMap.clear();
    localMap.clear();

    const mockDocument = {
      get cookie() {
        return cookieStore;
      },
      set cookie(val: string) {
        if (val.toLowerCase().includes("max-age=0")) {
          cookieStore = "";
        } else {
          // extract name=val
          const parts = val.split(";")[0];
          cookieStore = parts;
        }
      },
    };

    const mockSessionStorage = {
      getItem: (key: string) => sessionMap.get(key) ?? null,
      setItem: (key: string, val: string) => sessionMap.set(key, val),
      removeItem: (key: string) => sessionMap.delete(key),
      clear: () => sessionMap.clear(),
    };

    const mockLocalStorage = {
      getItem: (key: string) => localMap.get(key) ?? null,
      setItem: (key: string, val: string) => localMap.set(key, val),
      removeItem: (key: string) => localMap.delete(key),
      clear: () => localMap.clear(),
    };

    vi.stubGlobal("document", mockDocument);
    vi.stubGlobal("sessionStorage", mockSessionStorage);
    vi.stubGlobal("localStorage", mockLocalStorage);
    vi.stubGlobal("window", {
      location: { search: "", pathname: "/" },
      sessionStorage: mockSessionStorage,
      localStorage: mockLocalStorage,
      document: mockDocument,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("setReferralCode 호출 시 쿠키와 로컬스토리지에 추천인 코드가 정상 저장되어야 한다 (A로 위임)", () => {
    setReferralCode("CW123456");

    expect(cookieStore).toContain(`${REFERRAL_COOKIE_NAME}=CW123456`);
    expect(localMap.get(REFERRAL_STORAGE_KEY)).toBe("CW123456");
    expect(sessionMap.get("coway_referral_code")).toBeUndefined();
    expect(getReferralCode()).toBe("CW123456");
  });

  it("쿠키가 존재할 경우 쿠키의 추천인 코드를 최우선으로 반환해야 한다", () => {
    cookieStore = `${REFERRAL_COOKIE_NAME}=COOKIE_CODE`;
    localMap.set(REFERRAL_STORAGE_KEY, "SESSION_CODE");

    expect(getReferralCode()).toBe("COOKIE_CODE");
  });

  it("쿠키가 없을 경우 sessionStorage의 추천인 코드로 fallback 되어야 한다", () => {
    cookieStore = "";
    sessionMap.set("coway_referral_code", "FALLBACK_CODE");

    expect(getReferralCode()).toBe("FALLBACK_CODE");
  });

  it("initReferralTracking: URL에 rc 파라미터가 있을 때 쿠키로 30일 귀속되어야 한다", () => {
    vi.stubGlobal("window", {
      location: { search: "?rc=CW_INBOUND_99", pathname: "/" },
      sessionStorage: {
        getItem: (k: string) => sessionMap.get(k) ?? null,
        setItem: (k: string, v: string) => sessionMap.set(k, v),
        removeItem: (k: string) => sessionMap.delete(k),
      },
      localStorage: {
        getItem: (k: string) => localMap.get(k) ?? null,
        setItem: (k: string, v: string) => localMap.set(k, v),
        removeItem: (k: string) => localMap.delete(k),
      },
      document: {
        get cookie() { return cookieStore; },
        set cookie(v: string) {
          if (v.toLowerCase().includes("max-age=0")) {
            cookieStore = "";
          } else {
            cookieStore = v.split(";")[0];
          }
        },
      },
    });

    const activeCode = initReferralTracking();
    expect(activeCode).toBe("CW_INBOUND_99");
    expect(getReferralCode()).toBe("CW_INBOUND_99");
  });

  it("clearReferralCode 호출 시 쿠키와 세션/로컬스토리지 모두 삭제되어야 한다", () => {
    setReferralCode("CW_TEST");
    expect(getReferralCode()).toBe("CW_TEST");

    clearReferralCode();
    expect(getReferralCode()).toBeNull();
    expect(localMap.get(REFERRAL_STORAGE_KEY)).toBeUndefined();
  });
});
