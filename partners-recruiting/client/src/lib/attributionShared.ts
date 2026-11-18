export type Attribution = {
  referralCode?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
};

export type StoredAttribution = Attribution & {
  pendingRef?: string;
  savedAt?: number;
};

export const VISITOR_KEY = "coway-partners-visitor-id";
export const ATTRIBUTION_KEY = "coway-partners-attribution";
export const INVALID_SESSION_KEY = "coway-partners-ref-invalid";
export const THIRTY_DAYS_MS = 30 * 24 * 3600 * 1000;
export const REF_RE = /^[A-Z0-9_-]{3,32}$/;
export const UTM_MAX = 120;
export const pickUtm = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim().length > 0 && v.trim().length <= UTM_MAX ? v.trim() : undefined;

export function getInvalidCache(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(INVALID_SESSION_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function addInvalidCache(code: string) {
  if (typeof window === "undefined") return;
  try {
    const list = getInvalidCache();
    if (!list.includes(code)) {
      list.push(code);
      sessionStorage.setItem(INVALID_SESSION_KEY, JSON.stringify(list));
    }
  } catch { /* ignore */ }
}
