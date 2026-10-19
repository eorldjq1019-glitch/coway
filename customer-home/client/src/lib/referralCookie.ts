import {
  COOKIE_NAME,
  STORAGE_KEY,
  THIRTY_DAYS_SEC,
  LEGACY_COOKIE_NAME,
  LEGACY_STORAGE_KEY,
  getStoredReferralCode,
  saveReferralCode,
  clearReferralCode as clearStoredReferralCode,
} from "@/hooks/useReferralAttribution";

export const REFERRAL_COOKIE_NAME = COOKIE_NAME;
export const REFERRAL_STORAGE_KEY = STORAGE_KEY;
export const THIRTY_DAYS_SECONDS = THIRTY_DAYS_SEC;

export const LEGACY_REFERRAL_COOKIE_NAME = LEGACY_COOKIE_NAME;
export const LEGACY_REFERRAL_STORAGE_KEY = LEGACY_STORAGE_KEY;

export function setReferralCode(code: string): void {
  saveReferralCode(code);
}

export function getReferralCode(): string | null {
  const code = getStoredReferralCode();
  return code || null;
}

export function initReferralTracking(): string | null {
  if (typeof window === "undefined") return null;

  try {
    const pathname = window.location?.pathname || "/";
    if (!pathname.startsWith("/m/")) {
      const search = window.location?.search || "";
      const params = new URLSearchParams(search);
      const code = params.get("ref") || params.get("rc") || params.get("referralCode");
      if (code && code.trim()) {
        saveReferralCode(code);
      }
    }
  } catch {
    // ignore
  }

  return getReferralCode();
}

export function clearReferralCode(): void {
  clearStoredReferralCode();
}
