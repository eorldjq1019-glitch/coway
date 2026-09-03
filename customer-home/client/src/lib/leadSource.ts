export interface LeadSourceInfo {
  referrer?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  shareToken?: string;
  partnerCode?: string;
  cta?: "phone" | "kakao" | "form";
}

const SOURCE_STORAGE_KEY = "coway_lead_source_v1";

export function extractLeadSource(cta: "phone" | "kakao" | "form" = "form"): LeadSourceInfo {
  if (typeof window === "undefined") {
    return { cta };
  }

  try {
    const url = new URL(window.location.href);
    const utm_source = url.searchParams.get("utm_source") || undefined;
    const utm_medium = url.searchParams.get("utm_medium") || undefined;
    const utm_campaign = url.searchParams.get("utm_campaign") || undefined;
    const shareToken = url.searchParams.get("r") || url.pathname.match(/\/r\/([a-zA-Z0-9_-]+)/)?.[1] || undefined;
    const partnerCode = url.searchParams.get("rc") || undefined;
    const referrer = document.referrer || undefined;

    const sourceData: LeadSourceInfo = {
      referrer,
      utm_source,
      utm_medium,
      utm_campaign,
      shareToken,
      partnerCode,
      cta,
    };

    // Store in session storage if contains any marketing tag
    if (utm_source || shareToken || partnerCode) {
      sessionStorage.setItem(SOURCE_STORAGE_KEY, JSON.stringify(sourceData));
    }

    const saved = sessionStorage.getItem(SOURCE_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return { ...parsed, cta };
    }

    return sourceData;
  } catch {
    return { cta };
  }
}
