import {
  ATTRIBUTION_KEY,
  THIRTY_DAYS_MS,
  REF_RE,
  addInvalidCache,
  type StoredAttribution,
} from "./attributionShared";

export function isReferralVerified(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(ATTRIBUTION_KEY);
    if (!raw) return false;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return false;
    const obj = parsed as Record<string, unknown>;
    const ref = typeof obj.referralCode === "string" ? obj.referralCode : undefined;
    if (!ref || !REF_RE.test(ref)) return false;
    const saved = typeof obj.savedAt === "number" && Number.isFinite(obj.savedAt) ? obj.savedAt : undefined;
    if (saved === undefined) return false;
    const now = Date.now();
    return saved <= now && now - saved < THIRTY_DAYS_MS;
  } catch {
    return false;
  }
}

export async function verifyPendingReferral(
  check: (code: string) => Promise<"valid" | "invalid" | "unknown">
): Promise<"valid" | "invalid" | "unknown" | "none"> {
  if (typeof window === "undefined") return "none";
  let stored: StoredAttribution = {};
  try {
    const raw = localStorage.getItem(ATTRIBUTION_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        stored = parsed as StoredAttribution;
      }
    }
  } catch {
    return "none";
  }

  const now = Date.now();
  const isStoredValid =
    typeof stored.savedAt === "number" &&
    stored.savedAt <= now &&
    now - stored.savedAt < THIRTY_DAYS_MS;
  if (!isStoredValid) {
    return "none";
  }

  if (
    (typeof stored.referralCode === "string" && REF_RE.test(stored.referralCode)) ||
    typeof stored.pendingRef !== "string" ||
    !REF_RE.test(stored.pendingRef)
  ) {
    return "none";
  }

  const codeToVerify = stored.pendingRef;
  let status: "valid" | "invalid" | "unknown";
  try {
    status = await check(codeToVerify);
  } catch {
    status = "unknown";
  }

  try {
    const rawAfter = localStorage.getItem(ATTRIBUTION_KEY);
    let currentStored: StoredAttribution = {};
    if (rawAfter) {
      const parsed: unknown = JSON.parse(rawAfter);
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        currentStored = parsed as StoredAttribution;
      }
    }

    if (status === "valid") {
      currentStored.referralCode = codeToVerify;
      delete currentStored.pendingRef;
      currentStored.savedAt = Date.now();
      localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(currentStored));
    } else if (status === "invalid") {
      delete currentStored.pendingRef;
      const hasOther = Boolean(
        currentStored.utmSource || currentStored.utmMedium || currentStored.utmCampaign || currentStored.utmContent
      );
      if (hasOther) {
        localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(currentStored));
      } else {
        localStorage.removeItem(ATTRIBUTION_KEY);
      }
      addInvalidCache(codeToVerify);
    }
  } catch {
    /* ignore storage errors */
  }

  return status;
}
