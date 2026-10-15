import { useEffect } from "react";

export const COOKIE_NAME = "cw_ref_code";
export const STORAGE_KEY = "cw_referral_code";
export const THIRTY_DAYS_SEC = 30 * 24 * 60 * 60; // 2,592,000s

export function getStoredReferralCode(): string {
  if (typeof window === "undefined" || typeof document === "undefined") return "";

  // 1. 쿠키 확인 (가장 마지막에 설정된 쿠키 값 우선)
  const matches = Array.from(
    document.cookie.matchAll(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]*)`, "g"))
  );
  if (matches.length > 0) {
    const lastMatch = matches[matches.length - 1];
    if (lastMatch && lastMatch[1]) {
      const val = decodeURIComponent(lastMatch[1]).trim();
      if (val) return val;
    }
  }

  // 2. 로컬스토리지 폴백 확인
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && stored.trim()) return stored.trim();
  } catch {}

  return "";
}

export function saveReferralCode(code: string): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const cleanCode = code ? code.trim().toUpperCase() : "";
  if (!cleanCode || cleanCode.length < 1 || cleanCode.length > 32) return;

  // 30일 만료 쿠키 저장 (SameSite=Lax)
  document.cookie = `${COOKIE_NAME}=${encodeURIComponent(cleanCode)}; max-age=${THIRTY_DAYS_SEC}; path=/; SameSite=Lax`;
  // 로컬스토리지에 이중 저장
  try {
    window.localStorage.setItem(STORAGE_KEY, cleanCode);
  } catch {}
}

export function clearReferralCode(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  document.cookie = `${COOKIE_NAME}=; max-age=0; path=/; SameSite=Lax`;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

export function useReferralAttribution() {
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    if (window.location.pathname.startsWith("/m/")) return;

    const params = new URLSearchParams(window.location.search);
    const refCode = params.get("ref") || params.get("rc");

    if (refCode) {
      saveReferralCode(refCode);
    }
  }, []);
}
