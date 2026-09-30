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
  const params = new URLSearchParams(window.location.search);
  const refParam = (params.get("ref")?.trim() || params.get("rc")?.trim()) || undefined;
  const incomingRef = refParam ? refParam.toUpperCase() : undefined;
  const incomingUtm = {
    utmSource: params.get("utm_source")?.trim() || undefined,
    utmMedium: params.get("utm_medium")?.trim() || undefined,
    utmCampaign: params.get("utm_campaign")?.trim() || undefined,
  };

  // 저장된 값 읽기 (예외 전부 삼킴)
  let stored: StoredAttribution = {};
  try {
    const raw = localStorage.getItem(ATTRIBUTION_KEY);
    if (raw) stored = JSON.parse(raw) as StoredAttribution;
  } catch { /* ignore */ }

  // 30일 만료 검사
  const now = Date.now();
  const isStoredValid =
    typeof stored.savedAt === "number" && now - stored.savedAt < THIRTY_DAYS_MS;
  if (!isStoredValid) {
    // savedAt 없거나 30일 경과 → 폐기
    if (stored.savedAt !== undefined || Object.keys(stored).length > 0) {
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
