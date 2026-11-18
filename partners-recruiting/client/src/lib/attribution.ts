import {
  VISITOR_KEY,
  ATTRIBUTION_KEY,
  THIRTY_DAYS_MS,
  REF_RE,
  pickUtm,
  getInvalidCache,
  type Attribution,
  type StoredAttribution,
} from "./attributionShared";

export type { Attribution } from "./attributionShared";
export { isReferralVerified, verifyPendingReferral } from "./attributionVerify";

export function getVisitorId() {
  try {
    const existing = localStorage.getItem(VISITOR_KEY);
    if (existing) return existing;
    const created = crypto.randomUUID();
    try { localStorage.setItem(VISITOR_KEY, created); } catch { /* ignore */ }
    return created;
  } catch {
    return crypto.randomUUID();
  }
}

export function getAttribution(): Attribution {
  if (typeof window === "undefined") return {};

  const params = new URLSearchParams(window.location.search);
  const refParam = (params.get("ref")?.trim() || params.get("rc")?.trim()) || undefined;
  const candidate = refParam ? refParam.toUpperCase() : undefined;
  const incomingRef = candidate && REF_RE.test(candidate) ? candidate : undefined;
  const incomingUtm = {
    utmSource: pickUtm(params.get("utm_source")),
    utmMedium: pickUtm(params.get("utm_medium")),
    utmCampaign: pickUtm(params.get("utm_campaign")),
    utmContent: pickUtm(params.get("utm_content")),
  };

  const fbclid = params.get("fbclid")?.trim();
  if (!incomingUtm.utmSource && fbclid) {
    incomingUtm.utmSource = "meta";
    if (!incomingUtm.utmMedium) {
      incomingUtm.utmMedium = "paid_social";
    }
  }

  // 저장된 값 읽기 (예외 전부 삼킴)
  let stored: StoredAttribution = {};
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(ATTRIBUTION_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        const obj = parsed as Record<string, unknown>;
        const ref =
          typeof obj.referralCode === "string" && REF_RE.test(obj.referralCode)
            ? obj.referralCode
            : undefined;
        const pending =
          typeof obj.pendingRef === "string" && REF_RE.test(obj.pendingRef)
            ? obj.pendingRef
            : undefined;
        const utmS = pickUtm(obj.utmSource);
        const utmM = pickUtm(obj.utmMedium);
        const utmC = pickUtm(obj.utmCampaign);
        const utmCt = pickUtm(obj.utmContent);
        const saved =
          typeof obj.savedAt === "number" && Number.isFinite(obj.savedAt)
            ? obj.savedAt
            : undefined;
        stored = {
          ...(ref ? { referralCode: ref } : {}),
          ...(pending ? { pendingRef: pending } : {}),
          ...(utmS ? { utmSource: utmS } : {}),
          ...(utmM ? { utmMedium: utmM } : {}),
          ...(utmC ? { utmCampaign: utmC } : {}),
          ...(utmCt ? { utmContent: utmCt } : {}),
          ...(saved !== undefined ? { savedAt: saved } : {}),
        };
      }
    }
  } catch { /* ignore */ }

  // 30일 만료 검사
  const now = Date.now();
  const isStoredValid =
    typeof stored.savedAt === "number" &&
    stored.savedAt <= now &&
    now - stored.savedAt < THIRTY_DAYS_MS;
  if (!isStoredValid) {
    if (raw !== null) {
      try { localStorage.removeItem(ATTRIBUTION_KEY); } catch { /* ignore */ }
    }
    stored = {};
  }

  let codeChanged = false;
  // 1. 저장된 유효 referralCode(고정) 가 있으면 URL 의 코드는 무시, pendingRef 는 지운다
  if (stored.referralCode) {
    delete stored.pendingRef;
  } else {
    // 2. 고정 코드가 없으면: URL 코드가 음성 캐시에 있으면 제외, 아니면 pendingRef 저장 (기존 후보 덮어씀)
    if (incomingRef) {
      const isInvalidCached = getInvalidCache().includes(incomingRef);
      if (!isInvalidCached) {
        if (stored.pendingRef !== incomingRef) {
          codeChanged = true;
          stored.pendingRef = incomingRef;
        }
      }
    }
  }

  // 3. 반환값의 referralCode: 고정 코드 ?? pendingRef
  const finalRef = stored.referralCode ?? stored.pendingRef;

  // UTM last-touch 병합: URL에 있는 건 새 값, 없는 건 저장값 유지
  const finalUtm: Pick<StoredAttribution, "utmSource" | "utmMedium" | "utmCampaign" | "utmContent"> = {
    utmSource: incomingUtm.utmSource ?? stored.utmSource,
    utmMedium: incomingUtm.utmMedium ?? stored.utmMedium,
    utmCampaign: incomingUtm.utmCampaign ?? stored.utmCampaign,
    utmContent: incomingUtm.utmContent ?? stored.utmContent,
  };

  const hasAnything = Boolean(finalRef) || Object.values(finalUtm).some(Boolean);
  if (hasAnything) {
    const savedAt = codeChanged
      ? now
      : stored.referralCode
        ? (stored.savedAt ?? now)
        : (stored.savedAt ?? now);

    const toStore: StoredAttribution = {
      ...(stored.referralCode ? { referralCode: stored.referralCode } : {}),
      ...(stored.pendingRef ? { pendingRef: stored.pendingRef } : {}),
      ...Object.fromEntries(
        Object.entries(finalUtm).filter(([, v]) => v !== undefined)
      ),
      savedAt,
    };
    try { localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(toStore)); } catch { /* ignore */ }
  }

  const result: Attribution = {};
  if (finalRef) result.referralCode = finalRef;
  if (finalUtm.utmSource) result.utmSource = finalUtm.utmSource;
  if (finalUtm.utmMedium) result.utmMedium = finalUtm.utmMedium;
  if (finalUtm.utmCampaign) result.utmCampaign = finalUtm.utmCampaign;
  if (finalUtm.utmContent) result.utmContent = finalUtm.utmContent;
  return result;
}
