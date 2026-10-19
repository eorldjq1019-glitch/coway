export const REFERRAL_COOKIE_NAME = "coway_rc";
export const REFERRAL_STORAGE_KEY = "coway_referral_code";
export const THIRTY_DAYS_SECONDS = 2592000; // 30일 * 24시간 * 3600초

export function setReferralCode(code: string): void {
  if (!code || typeof document === "undefined") return;
  const trimmed = code.trim();
  if (!trimmed) return;

  // 30일 만료 쿠키 설정 (SameSite=Lax)
  document.cookie = `${REFERRAL_COOKIE_NAME}=${encodeURIComponent(trimmed)}; Max-Age=${THIRTY_DAYS_SECONDS}; SameSite=Lax; Path=/`;

  if (typeof sessionStorage !== "undefined") {
    try {
      sessionStorage.setItem(REFERRAL_STORAGE_KEY, trimmed);
    } catch {
      // ignore storage access error
    }
  }
}

export function getReferralCode(): string | null {
  if (typeof document === "undefined") return null;

  // 1. document.cookie 우선 파싱 (coway_rc 우선, 없으면 /m/ 링크 쿠키 cw_ref_code)
  const cookies = document.cookie.split(";");
  let cowayRc: string | null = null;
  let cwRefCode: string | null = null;
  for (const c of cookies) {
    const [name, ...valParts] = c.trim().split("=");
    if (name === REFERRAL_COOKIE_NAME) {
      const val = decodeURIComponent(valParts.join("=")).trim();
      if (val) cowayRc = val;
    } else if (name === "cw_ref_code") {
      const val = decodeURIComponent(valParts.join("=")).trim();
      if (val) cwRefCode = val;
    }
  }
  if (cowayRc) return cowayRc;
  if (cwRefCode) return cwRefCode;

  // 2. sessionStorage fallback
  if (typeof sessionStorage !== "undefined") {
    try {
      const stored = sessionStorage.getItem(REFERRAL_STORAGE_KEY);
      if (stored && stored.trim()) return stored.trim();
    } catch {
      // ignore storage access error
    }
  }

  return null;
}

export function initReferralTracking(): string | null {
  if (typeof window === "undefined") return null;

  try {
    const params = new URLSearchParams(window.location.search);
    const rc = params.get("rc") || params.get("referralCode");
    if (rc && rc.trim()) {
      setReferralCode(rc.trim());
      return rc.trim();
    }
  } catch {
    // ignore URL parsing error
  }

  return getReferralCode();
}

export function clearReferralCode(): void {
  if (typeof document !== "undefined") {
    document.cookie = `${REFERRAL_COOKIE_NAME}=; Max-Age=0; SameSite=Lax; Path=/`;
  }
  if (typeof sessionStorage !== "undefined") {
    try {
      sessionStorage.removeItem(REFERRAL_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}
