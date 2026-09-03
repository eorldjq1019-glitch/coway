import { z } from "zod";

export const PII_FORBIDDEN_KEYS = [
  "phone",
  "tel",
  "email",
  "name",
  "customerName",
  "residentNumber",
  "ssn",
  "password",
  "accountNumber",
  "address",
] as const;

export function hasPiiKeys(obj: unknown): boolean {
  if (!obj || typeof obj !== "object") return false;
  for (const key of Object.keys(obj)) {
    const lower = key.toLowerCase();
    if (PII_FORBIDDEN_KEYS.some((pii) => lower.includes(pii.toLowerCase()))) {
      return true;
    }
    const val = (obj as Record<string, unknown>)[key];
    if (val && typeof val === "object" && hasPiiKeys(val)) {
      return true;
    }
  }
  return false;
}

export const AnalyticsEventSchema = z.object({
  type: z.enum([
    "page_view",
    "step",
    "scene_view",
    "portal_open",
    "cta_click",
    "section_view",
    "apply_start",
    "apply_submit",
    "dwell",
  ]),
  name: z.string().min(1).max(100),
  ts: z.number().int().positive(),
  props: z.record(z.string(), z.unknown()).optional().default({}),
});

export type AnalyticsEvent = z.infer<typeof AnalyticsEventSchema>;

export const AnalyticsBatchSchema = z.object({
  app: z.enum(["customer", "partners"]),
  sid: z.string().min(8).max(128),
  events: z.array(AnalyticsEventSchema).min(1).max(50),
});

export type AnalyticsBatch = z.infer<typeof AnalyticsBatchSchema>;
