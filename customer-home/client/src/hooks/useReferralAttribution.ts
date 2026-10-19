import { useEffect } from "react";

export const COOKIE_NAME = "cw_ref_code";
export const STORAGE_KEY = "cw_referral_code";
export const THIRTY_DAYS_SEC = 30 * 24 * 60 * 60; // 2,592,000s

export const LEGACY_COOKIE_NAME = "coway_rc";
export const LEGACY_STORAGE_KEY = "coway_referral_code";

export const REFERRAL_CODE_REGEX = /^[A-Z0-9_-]{1,32}$/;

export function isValidReferralCode(code: string): boolean {
  return REFERRAL_CODE_REGEX.test(code);
}

function parseCookie(cookieStr: string, name: string): string {
  const matches = Array.from(
    cookieStr.matchAll(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`, "g"))
  );
  if (matches.length > 0) {
    const lastMatch = matches[matches.length - 1];
    if (lastMatch && lastMatch[1]) {
      return decodeURIComponent(lastMatch[1]).trim();
    }
  }
  return "";
}

export function getStoredReferralCode(): string {
  if (typeof window === "undefined" || typeof document === "undefined") return "";

  const cookieStr = typeof document.cookie === "string" ? document.cookie : "";

  // 1. 쿠키 확인 (가장 마지막에 설정된 쿠키 값 우선)
  const currentCookie = parseCookie(cookieStr, COOKIE_NAME).toUpperCase();
  if (currentCookie && isValidReferralCode(currentCookie)) {
    return currentCookie;
  }

  // 2. 로컬스토리지 폴백 확인
  try {
    if (window.localStorage) {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored && stored.trim()) {
        const upper = stored.trim().toUpperCase();
        if (isValidReferralCode(upper)) return upper;
      }
    }
  } catch {}

  // 3. 레거시 coway_rc 쿠키 호환 읽기 → A 형식(cw_ref_code)으로 한 번 옮겨 저장
  const legacyCookie = parseCookie(cookieStr, LEGACY_COOKIE_NAME).toUpperCase();
  if (legacyCookie && isValidReferralCode(legacyCookie)) {
    saveReferralCode(legacyCookie);
    return legacyCookie;
  }

  // 4. 레거시 sessionStorage coway_referral_code 호환 읽기 → A 형식으로 한 번 옮겨 저장
  try {
    if (typeof sessionStorage !== "undefined" && sessionStorage) {
      const legacySession = sessionStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacySession && legacySession.trim()) {
        const upper = legacySession.trim().toUpperCase();
        if (isValidReferralCode(upper)) {
          saveReferralCode(upper);
          return upper;
        }
      }
    }
  } catch {}

  return "";
}

export function saveReferralCode(code: string): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const cleanCode = code ? code.trim().toUpperCase() : "";
  if (!cleanCode || !isValidReferralCode(cleanCode)) return;

  // 30일 만료 쿠키 저장 (SameSite=Lax)
  document.cookie = `${COOKIE_NAME}=${encodeURIComponent(cleanCode)}; max-age=${THIRTY_DAYS_SEC}; path=/; SameSite=Lax`;
  // 로컬스토리지에 이중 저장
  try {
    if (window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, cleanCode);
    }
  } catch {}
}

export function clearReferralCode(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  document.cookie = `${LEGACY_COOKIE_NAME}=; max-age=0; path=/; SameSite=Lax`;
  document.cookie = `${COOKIE_NAME}=; max-age=0; path=/; SameSite=Lax`;
  try {
    if (typeof sessionStorage !== "undefined" && sessionStorage) {
      sessionStorage.removeItem(LEGACY_STORAGE_KEY);
    }
  } catch {}
  try {
    if (window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {}
}

export function useReferralAttribution() {
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const pathname = window.location.pathname || "/";
    if (pathname.startsWith("/m/")) return;

    const params = new URLSearchParams(window.location.search);
    const refCode = params.get("ref") || params.get("rc") || params.get("referralCode");

    if (refCode) {
      saveReferralCode(refCode);
    }
  }, []);
}
