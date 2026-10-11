export function isOlderThanTwoYears(date: Date, now = new Date()): boolean {
  const twoYearsAgo = new Date(now);
  twoYearsAgo.setFullYear(now.getFullYear() - 2);
  return date.getTime() < twoYearsAgo.getTime();
}

export function kstHour(now: Date): number {
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const kst = new Date(utc + 9 * 3600000);
  return kst.getHours();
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

  const consentDate =
    typeof lead.marketingConsentAt === "string"
      ? new Date(lead.marketingConsentAt)
      : lead.marketingConsentAt;

  if (isOlderThanTwoYears(consentDate, now)) {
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

export function estimateCost(text: string): { type: "SMS" | "LMS"; won: number } {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code > 127) {
      bytes += 2;
    } else {
      bytes += 1;
    }
  }
  if (bytes <= 90) {
    return { type: "SMS", won: 18 };
  }
  return { type: "LMS", won: 45 };
}
