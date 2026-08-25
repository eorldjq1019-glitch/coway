import { useEffect } from "react";

const COOKIE_NAME = "cw_ref_code";
const STORAGE_KEY = "cw_referral_code";
const THIRTY_DAYS_SEC = 30 * 24 * 60 * 60; // 2,592,000s

export function getStoredReferralCode(): string {
  if (typeof window === "undefined") return "";

  // 1. 쿠키 확인
  const match = document.cookie.match(new RegExp(`(?:^|; )${COOKIE_NAME}=([^;]*)`));
  if (match && match[1]) {
    return decodeURIComponent(match[1]);
  }

  // 2. 로컬스토리지 폴백 확인
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored) return stored;

  return "";
}

export function useReferralAttribution() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const refCode = params.get("ref") || params.get("rc");

    if (refCode && refCode.trim()) {
      const cleanCode = refCode.trim().toUpperCase();
      // 30일 만료 쿠키 저장 (SameSite=Lax)
      document.cookie = `${COOKIE_NAME}=${encodeURIComponent(cleanCode)}; max-age=${THIRTY_DAYS_SEC}; path=/; SameSite=Lax`;
      // 로컬스토리지에 이중 저장
      window.localStorage.setItem(STORAGE_KEY, cleanCode);
    }
  }, []);
}
