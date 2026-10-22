import { toConsentDate } from "./consentTime.js";

export const CONSENT_TIME_FIELDS = [
  "marketingConsentAt",
  "marketingOptOutAt",
  "updatedAt",
] as const;

export type ConsentTimeField = (typeof CONSENT_TIME_FIELDS)[number];
export type SkipReason = "date-only" | "no-offset" | "unparseable";

export interface PlanFixResult {
  updates: Record<string, Date>;
  skipped: { field: string; reason: SkipReason }[];
}

export function planConsentTimeFix(data: Record<string, unknown>): PlanFixResult {
  const updates: Record<string, Date> = {};
  const skipped: { field: string; reason: SkipReason }[] = [];

  for (const field of CONSENT_TIME_FIELDS) {
    const raw = data[field];
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed) {
      skipped.push({ field, reason: "unparseable" });
      continue;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      skipped.push({ field, reason: "date-only" });
      continue;
    }
    if (!/(?:Z|[+-]\d{2}:\d{2})$/.test(trimmed)) {
      skipped.push({ field, reason: "no-offset" });
      continue;
    }
    const d = toConsentDate(trimmed);
    if (!d) {
      skipped.push({ field, reason: "unparseable" });
    } else {
      updates[field] = d;
    }
  }

  return { updates, skipped };
}
