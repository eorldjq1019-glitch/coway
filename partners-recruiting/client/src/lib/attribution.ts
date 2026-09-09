export type Attribution = {
  referralCode?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
};

const VISITOR_KEY = "coway-partners-visitor-id";
const ATTRIBUTION_KEY = "coway-partners-attribution";

export function getVisitorId() {
  const existing = localStorage.getItem(VISITOR_KEY);
  if (existing) return existing;
  const created = crypto.randomUUID();
  localStorage.setItem(VISITOR_KEY, created);
  return created;
}

export function getAttribution(): Attribution {
  const params = new URLSearchParams(window.location.search);
  const refParam = (params.get("ref")?.trim() || params.get("rc")?.trim()) || undefined;
  const incoming: Attribution = {
    referralCode: refParam ? refParam.toUpperCase() : undefined,
    utmSource: params.get("utm_source")?.trim() || undefined,
    utmMedium: params.get("utm_medium")?.trim() || undefined,
    utmCampaign: params.get("utm_campaign")?.trim() || undefined,
  };
  const hasIncoming = Object.values(incoming).some(Boolean);
  if (hasIncoming) localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(incoming));
  try { return hasIncoming ? incoming : JSON.parse(localStorage.getItem(ATTRIBUTION_KEY) || "{}"); } catch { return incoming; }
}
