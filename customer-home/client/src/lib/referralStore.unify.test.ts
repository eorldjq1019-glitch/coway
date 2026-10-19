import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  COOKIE_NAME,
  STORAGE_KEY,
  LEGACY_COOKIE_NAME,
  LEGACY_STORAGE_KEY,
  getStoredReferralCode,
  saveReferralCode,
} from "../hooks/useReferralAttribution";
import {
  getReferralCode,
  initReferralTracking,
} from "./referralCookie";

describe("referralStore.unify — 추천인 코드 통합 및 레거시 호환 검증", () => {
  let cookieMap = new Map<string, string>();
  let localStorageMap = new Map<string, string>();
  let sessionStorageMap = new Map<string, string>();

  function setupEnv(search = "", pathname = "/") {
    cookieMap.clear();
    localStorageMap.clear();
    sessionStorageMap.clear();

    const mockDocument = {
      get cookie() {
        return Array.from(cookieMap.entries())
          .map(([k, v]) => `${k}=${v}`)
          .join("; ");
      },
      set cookie(val: string) {
        const [pair, ...directives] = val.split(";").map((s) => s.trim());
        const eqIdx = pair.indexOf("=");
        if (eqIdx !== -1) {
          const k = pair.slice(0, eqIdx);
          const v = pair.slice(eqIdx + 1);
          const isMaxAgeZero = directives.some(
            (d) => d.toLowerCase() === "max-age=0"
          );
          if (isMaxAgeZero || !v) {
            cookieMap.delete(k);
          } else {
            cookieMap.set(k, v);
          }
        }
      },
    };

    const mockLocalStorage = {
      getItem: (k: string) => localStorageMap.get(k) ?? null,
      setItem: (k: string, v: string) => localStorageMap.set(k, String(v)),
      removeItem: (k: string) => localStorageMap.delete(k),
      clear: () => localStorageMap.clear(),
    };

    const mockSessionStorage = {
      getItem: (k: string) => sessionStorageMap.get(k) ?? null,
      setItem: (k: string, v: string) => sessionStorageMap.set(k, String(v)),
      removeItem: (k: string) => sessionStorageMap.delete(k),
      clear: () => sessionStorageMap.clear(),
    };

    const mockWindow = {
      location: {
        pathname,
        search,
      },
      document: mockDocument,
      localStorage: mockLocalStorage,
      sessionStorage: mockSessionStorage,
    };

    vi.stubGlobal("document", mockDocument);
    vi.stubGlobal("localStorage", mockLocalStorage);
    vi.stubGlobal("sessionStorage", mockSessionStorage);
    vi.stubGlobal("window", mockWindow);
  }

  beforeEach(() => {
    setupEnv();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("① ?rc=ab12 → 쿠키 cw_ref_code=AB12 하나만 새로 생김(coway_rc 안 생김)", () => {
    setupEnv("?rc=ab12", "/");
    initReferralTracking();

    expect(cookieMap.get(COOKIE_NAME)).toBe("AB12");
    expect(cookieMap.has(LEGACY_COOKIE_NAME)).toBe(false);
    expect(localStorageMap.get(STORAGE_KEY)).toBe("AB12");
    expect(sessionStorageMap.has(LEGACY_STORAGE_KEY)).toBe(false);
    expect(getStoredReferralCode()).toBe("AB12");
  });

  it("② ?referralCode=ab12 → A 의 읽기가 AB12", () => {
    setupEnv("?referralCode=ab12", "/");
    initReferralTracking();

    expect(getStoredReferralCode()).toBe("AB12");
    expect(cookieMap.get(COOKIE_NAME)).toBe("AB12");
  });

  it("③ 옛 coway_rc=xy34 만 있음 → 읽기 XY34 + cw_ref_code 로 옮겨짐", () => {
    setupEnv("", "/");
    cookieMap.set(LEGACY_COOKIE_NAME, "xy34");
    expect(cookieMap.has(COOKIE_NAME)).toBe(false);

    const read = getStoredReferralCode();
    expect(read).toBe("XY34");
    expect(cookieMap.get(COOKIE_NAME)).toBe("XY34");
    expect(localStorageMap.get(STORAGE_KEY)).toBe("XY34");
    expect(cookieMap.get(LEGACY_COOKIE_NAME)).toBe("xy34");
  });

  it("③-추가 옛 sessionStorage coway_referral_code=sess99 만 있음 → 읽기 SESS99 + cw_ref_code 로 옮겨짐", () => {
    setupEnv("", "/");
    sessionStorageMap.set(LEGACY_STORAGE_KEY, "sess99");
    expect(cookieMap.has(COOKIE_NAME)).toBe(false);

    const read = getStoredReferralCode();
    expect(read).toBe("SESS99");
    expect(cookieMap.get(COOKIE_NAME)).toBe("SESS99");
    expect(localStorageMap.get(STORAGE_KEY)).toBe("SESS99");
  });

  it("④ 배너 읽기(B 래퍼)와 상담 기본값 읽기(A)가 같은 값", () => {
    setupEnv("", "/");
    saveReferralCode("partner99");

    const bannerCode = getReferralCode();
    const consultDefaultCode = getStoredReferralCode();

    expect(bannerCode).toBe("PARTNER99");
    expect(consultDefaultCode).toBe("PARTNER99");
    expect(bannerCode).toBe(consultDefaultCode);
  });

  it("⑤ 형식 틀린 값(공백·특수문자) 저장 안 됨", () => {
    setupEnv("", "/");
    saveReferralCode("CODE 123");
    expect(getStoredReferralCode()).toBe("");
    expect(cookieMap.has(COOKIE_NAME)).toBe(false);

    saveReferralCode("CODE@#$!");
    expect(getStoredReferralCode()).toBe("");
    expect(cookieMap.has(COOKIE_NAME)).toBe(false);

    saveReferralCode("CODE/SLASH");
    expect(getStoredReferralCode()).toBe("");
    expect(cookieMap.has(COOKIE_NAME)).toBe(false);

    saveReferralCode("A".repeat(33));
    expect(getStoredReferralCode()).toBe("");
    expect(cookieMap.has(COOKIE_NAME)).toBe(false);
  });
});
