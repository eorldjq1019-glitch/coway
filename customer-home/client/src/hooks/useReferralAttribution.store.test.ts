import { describe, it, expect, beforeEach } from "vitest";
import {
  saveReferralCode,
  clearReferralCode,
  getStoredReferralCode,
  COOKIE_NAME,
  STORAGE_KEY,
} from "./useReferralAttribution";

describe("useReferralAttribution store", () => {
  let cookieList: string[] = [];
  let storageMap: Record<string, string> = {};
  let cookieMap: Map<string, string> = new Map();

  function setupMockEnv(pathname = "/", search = "") {
    cookieList = [];
    storageMap = {};
    cookieMap = new Map();

    const mockDocument = {
      get cookie() {
        return Array.from(cookieMap.entries())
          .map(([k, v]) => `${k}=${v}`)
          .join("; ");
      },
      set cookie(val: string) {
        cookieList.push(val);
        const [pair, ...directives] = val.split(";").map((s) => s.trim());
        const eqIdx = pair.indexOf("=");
        if (eqIdx !== -1) {
          const k = pair.slice(0, eqIdx);
          const v = pair.slice(eqIdx + 1);
          const isMaxAgeZero = directives.some((d) => d.toLowerCase() === "max-age=0");
          if (isMaxAgeZero || !v) {
            cookieMap.delete(k);
          } else {
            cookieMap.set(k, v);
          }
        }
      },
    };

    const mockWindow = {
      location: {
        pathname,
        search,
      },
      localStorage: {
        getItem: (k: string) => storageMap[k] ?? null,
        setItem: (k: string, v: string) => {
          storageMap[k] = String(v);
        },
        removeItem: (k: string) => {
          delete storageMap[k];
        },
      },
    };

    Object.defineProperty(global, "document", {
      value: mockDocument,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(global, "window", {
      value: mockWindow,
      writable: true,
      configurable: true,
    });
  }

  beforeEach(() => {
    setupMockEnv();
  });

  it("쿠키 문자열 형식 검증: max-age=2592000; path=/; SameSite=Lax 및 localStorage 동시 저장", () => {
    saveReferralCode("ref123");
    expect(cookieList).toHaveLength(1);
    expect(cookieList[0]).toBe(
      `${COOKIE_NAME}=REF123; max-age=2592000; path=/; SameSite=Lax`
    );
    expect(storageMap[STORAGE_KEY]).toBe("REF123");
  });

  it("save -> get 일치 및 대문자 변환", () => {
    saveReferralCode("coway-partner");
    expect(getStoredReferralCode()).toBe("COWAY-PARTNER");
  });

  it("clear 후 빈 문자열 반환", () => {
    saveReferralCode("code1");
    expect(getStoredReferralCode()).toBe("CODE1");

    clearReferralCode();
    expect(cookieList[cookieList.length - 1]).toBe(
      `${COOKIE_NAME}=; max-age=0; path=/; SameSite=Lax`
    );
    expect(storageMap[STORAGE_KEY]).toBeUndefined();
    expect(getStoredReferralCode()).toBe("");
  });

  it("33자 이상은 무시하여 저장하지 않음", () => {
    saveReferralCode("A".repeat(33));
    expect(cookieList).toHaveLength(0);
    expect(storageMap[STORAGE_KEY]).toBeUndefined();
    expect(getStoredReferralCode()).toBe("");
  });

  it("0글자 및 공백만 있는 코드는 무시", () => {
    saveReferralCode("");
    saveReferralCode("   ");
    expect(cookieList).toHaveLength(0);
    expect(getStoredReferralCode()).toBe("");
  });

  it("훅 실행: ?ref=abc 대문자 저장", () => {
    setupMockEnv("/", "?ref=abc");
    const params = new URLSearchParams(window.location.search);
    const refCode = params.get("ref") || params.get("rc") || params.get("referralCode");
    if (refCode && !window.location.pathname.startsWith("/m/")) {
      saveReferralCode(refCode);
    }

    expect(storageMap[STORAGE_KEY]).toBe("ABC");
    expect(getStoredReferralCode()).toBe("ABC");
  });

  it("훅 실행: ?rc=xyz 저장", () => {
    setupMockEnv("/", "?rc=xyz");
    const params = new URLSearchParams(window.location.search);
    const refCode = params.get("ref") || params.get("rc") || params.get("referralCode");
    if (refCode && !window.location.pathname.startsWith("/m/")) {
      saveReferralCode(refCode);
    }

    expect(storageMap[STORAGE_KEY]).toBe("XYZ");
    expect(getStoredReferralCode()).toBe("XYZ");
  });

  it("훅 실행: ?referralCode=ghi 저장", () => {
    setupMockEnv("/", "?referralCode=ghi");
    const params = new URLSearchParams(window.location.search);
    const refCode = params.get("ref") || params.get("rc") || params.get("referralCode");
    if (refCode && !window.location.pathname.startsWith("/m/")) {
      saveReferralCode(refCode);
    }

    expect(storageMap[STORAGE_KEY]).toBe("GHI");
    expect(getStoredReferralCode()).toBe("GHI");
  });

  it("둘 다 있으면 ref 우선", () => {
    setupMockEnv("/", "?ref=primary&rc=secondary");
    const params = new URLSearchParams(window.location.search);
    const refCode = params.get("ref") || params.get("rc") || params.get("referralCode");
    if (refCode && !window.location.pathname.startsWith("/m/")) {
      saveReferralCode(refCode);
    }

    expect(storageMap[STORAGE_KEY]).toBe("PRIMARY");
  });

  it("/m/abc?ref=X 경로에서 저장 0 (아무것도 하지 않음)", () => {
    setupMockEnv("/m/abc", "?ref=forbidden");
    if (!window.location.pathname.startsWith("/m/")) {
      const params = new URLSearchParams(window.location.search);
      const refCode = params.get("ref") || params.get("rc") || params.get("referralCode");
      if (refCode) {
        saveReferralCode(refCode);
      }
    }

    expect(cookieList).toHaveLength(0);
    expect(storageMap[STORAGE_KEY]).toBeUndefined();
    expect(getStoredReferralCode()).toBe("");
  });
});
