import { createConsultationActivity } from "./crm.js";
import { captureServerError } from "../_core/monitoring.js";

function summarizeSource(source: unknown): string {
  if (typeof source === "string" && source.trim()) {
    return source.trim();
  }
  if (source && typeof source === "object") {
    const s = source as Record<string, unknown>;
    const landingSlug = typeof s.landingSlug === "string" && s.landingSlug.trim() ? s.landingSlug.trim() : null;
    if (landingSlug) {
      return `랜딩 ${landingSlug}`;
    }
    if (typeof s.landing === "string" && s.landing.trim()) {
      const trimmedLanding = s.landing.trim();
      if (trimmedLanding.startsWith("/p/")) {
        const slug = trimmedLanding.slice(3).trim();
        if (slug) {
          return `랜딩 ${slug}`;
        }
      }
      return `랜딩 ${trimmedLanding}`;
    }
    if (typeof s.path === "string" && s.path.trim()) {
      return s.path.trim();
    }
    return "홈페이지";
  }
  return "홈페이지";
}

function extractUtm(input: any): Record<string, unknown> | undefined {
  if (input?.utm && typeof input.utm === "object") {
    return input.utm as Record<string, unknown>;
  }
  if (input?.source && typeof input.source === "object") {
    const s = input.source as Record<string, unknown>;
    if (s.utm && typeof s.utm === "object") {
      return s.utm as Record<string, unknown>;
    }
    const entries = Object.entries(s).filter(([k]) => k.startsWith("utm_"));
    if (entries.length > 0) {
      return Object.fromEntries(entries);
    }
  }
  return undefined;
}

export async function recordReapplyActivity(existingId: string | number, input: any): Promise<void> {
  try {
    const sourceSummary = summarizeSource(input?.source);
    const productIds = Array.isArray(input?.planJson?.productIds) ? input.planJson.productIds : [];
    const count = productIds.length;
    const marketingNotice = input?.marketingConsent ? ", 광고 수신 동의" : "";
    const body = `재신청 접수 — 출처: ${sourceSummary}, 품목 ${count}개${marketingNotice}`;

    const utm = extractUtm(input);
    const metadataJson: Record<string, unknown> = {
      source: input?.source ?? null,
      productIds,
      marketingConsent: Boolean(input?.marketingConsent),
      hasReferralCode: Boolean(input?.referralCode),
      ...(utm ? { utm } : {}),
    };

    await createConsultationActivity({
      consultationId: String(existingId),
      type: "reapplied" as any,
      channel: "internal",
      body,
      metadataJson,
    });
  } catch (err) {
    captureServerError(err, { stage: "consultations.recordReapplyActivity", existingId });
  }
}
