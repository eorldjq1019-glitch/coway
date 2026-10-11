import { toKstDate } from "../../shared/kst.js";

export const TWO_YEARS_MS = 2 * 365 * 24 * 60 * 60 * 1000;

export function isOlderThanTwoYears(val: unknown, now: Date = new Date()): boolean {
  if (!val) return false;
  const d = toKstDate(val);
  return !isNaN(d.getTime()) && now.getTime() - d.getTime() >= TWO_YEARS_MS;
}

export function kstHour(now: Date = new Date()): number {
  return new Date(now.getTime() + 9 * 3600 * 1000).getUTCHours();
}

export interface LeadForAdCheck {
  marketingConsentAt?: Date | string | null;
  marketingOptOutAt?: Date | string | null;
}

export type AdCheckReason = "no_consent" | "opted_out" | "consent_expired" | "night";

export type AdCheckResult =
  | { ok: true }
  | { ok: false; reason: AdCheckReason };

export function checkAdAllowed(lead: LeadForAdCheck, now = new Date()): AdCheckResult {
  if (!lead.marketingConsentAt) {
    return { ok: false, reason: "no_consent" };
  }
  if (lead.marketingOptOutAt) {
    return { ok: false, reason: "opted_out" };
  }

  if (isOlderThanTwoYears(lead.marketingConsentAt, now)) {
    return { ok: false, reason: "consent_expired" };
  }

  const hour = kstHour(now);
  if (hour >= 21 || hour < 8) {
    return { ok: false, reason: "night" };
  }

  return { ok: true };
}

export function decorateAd(
  body: string,
  { company, optOutNumber }: { company: string; optOutNumber: string }
): string {
  if (!optOutNumber || !optOutNumber.trim()) {
    throw new Error("광고 발송을 위한 무료수신거부 번호가 설정되지 않았습니다.");
  }
  return `(광고)[${company}] ${body}\n무료수신거부 ${optOutNumber.trim()}`;
}

export function estimateCost(
  text: string,
  provider: "solapi" | "aligo" = "solapi"
): { type: "SMS" | "LMS"; won: number } {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code > 127) {
      bytes += 2;
    } else {
      bytes += 1;
    }
  }
  const isSms = bytes <= 90;
  if (provider === "aligo") {
    return { type: isSms ? "SMS" : "LMS", won: isSms ? 8.4 : 25.9 };
  }
  return { type: isSms ? "SMS" : "LMS", won: isSms ? 18 : 45 };
}
