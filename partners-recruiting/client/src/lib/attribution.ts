export type Attribution = {
  referralCode?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
};

type StoredAttribution = Attribution & { savedAt?: number };

const VISITOR_KEY = "coway-partners-visitor-id";
const ATTRIBUTION_KEY = "coway-partners-attribution";
const THIRTY_DAYS_MS = 30 * 24 * 3600 * 1000;
const REF_RE = /^[A-Z0-9_-]{3,32}$/;
const UTM_MAX = 120;
const pickUtm = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim().length > 0 && v.trim().length <= UTM_MAX ? v.trim() : undefined;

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
  };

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
        const utmS = pickUtm(obj.utmSource);
        const utmM = pickUtm(obj.utmMedium);
        const utmC = pickUtm(obj.utmCampaign);
        const saved =
          typeof obj.savedAt === "number" && Number.isFinite(obj.savedAt)
            ? obj.savedAt
            : undefined;
        stored = {
          ...(ref ? { referralCode: ref } : {}),
          ...(utmS ? { utmSource: utmS } : {}),
          ...(utmM ? { utmMedium: utmM } : {}),
          ...(utmC ? { utmCampaign: utmC } : {}),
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

  // first-touch: 저장된 유효 코드가 있으면 URL 코드로 덮지 않음
  const finalRef = stored.referralCode ?? incomingRef;
  const codeChanged = !stored.referralCode && Boolean(incomingRef);

  // UTM last-touch 병합: URL에 있는 건 새 값, 없는 건 저장값 유지
  const finalUtm: Pick<StoredAttribution, "utmSource" | "utmMedium" | "utmCampaign"> = {
    utmSource: incomingUtm.utmSource ?? stored.utmSource,
    utmMedium: incomingUtm.utmMedium ?? stored.utmMedium,
    utmCampaign: incomingUtm.utmCampaign ?? stored.utmCampaign,
  };

  const hasAnything = Boolean(finalRef) || Object.values(finalUtm).some(Boolean);
  if (hasAnything) {
    // savedAt: 코드가 새로 저장될 때 현재 시각, 코드 유지되면 기존 savedAt, 코드 없이 UTM만이면 현재 시각
    const savedAt = codeChanged
      ? now
      : stored.referralCode
        ? (stored.savedAt ?? now)
        : now;

    const toStore: StoredAttribution = {
      ...(finalRef ? { referralCode: finalRef } : {}),
      ...Object.fromEntries(
        Object.entries(finalUtm).filter(([, v]) => v !== undefined)
      ),
      savedAt,
    };
    try { localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(toStore)); } catch { /* ignore */ }
  }

  // 반환값에 savedAt 제외 (Attribution 타입 그대로)
  const result: Attribution = {};
  if (finalRef) result.referralCode = finalRef;
  if (finalUtm.utmSource) result.utmSource = finalUtm.utmSource;
  if (finalUtm.utmMedium) result.utmMedium = finalUtm.utmMedium;
  if (finalUtm.utmCampaign) result.utmCampaign = finalUtm.utmCampaign;
  return result;
}
