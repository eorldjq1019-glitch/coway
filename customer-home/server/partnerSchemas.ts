import { z } from "zod";

export const messageChannels = ["sms", "kakao"] as const;
export const messageChannelSchema = z.enum(messageChannels);
export type MessageChannel = (typeof messageChannels)[number];

export const messageJobStatuses = [
  "draft",
  "scheduled",
  "ready",
  "sent",
  "failed",
  "cancelled",
] as const;
export const messageJobStatusSchema = z.enum(messageJobStatuses);
export type MessageJobStatus = (typeof messageJobStatuses)[number];

export const messageTemplateInputSchema = z.object({
  templateKey: z.string().trim().regex(/^[a-z_]{3,48}$/),
  name: z.string().trim().min(2).max(100),
  channel: messageChannelSchema,
  body: z.string().trim().min(4).max(2000),
  enabled: z.boolean(),
});

export const updateMessageJobInputSchema = z.object({
  id: z.string().min(1),
  status: messageJobStatusSchema,
  error: z.string().max(2000).optional(),
});

export const analyticsDaysInputSchema = z.object({
  days: z.number().int().min(1).max(365).default(30),
});

export const partnerSiteSettingsInputSchema = z.object({
  kakaoChannelUrl: z
    .string()
    .trim()
    .url("카카오 채널 URL 형식을 확인해 주세요.")
    .or(z.literal("")),
  messagingProvider: z
    .enum(["unconfigured", "solapi", "aligo", "twilio", "webhook"])
    .default("unconfigured"),
  heroTopEarning: z.string().trim().default(""),
  heroAvgEarning: z.string().trim().default(""),
  heroOfficeWorkerAvg: z.string().trim().default(""),
  evidenceNote: z.string().trim().optional(),
  selfRentalAllowed: z.boolean().default(true),
  commission: z
    .object({
      perUnitKrw: z.number().nullable(),
      byCategory: z.record(z.string(), z.number()).optional(),
      withholdingRate: z.number().default(0.033),
      asOf: z.string(),
    })
    .nullable()
    .optional(),
  recruitingClaims: z
    .object({
      supportMaxAmount: z.number().nullable().optional(),
      supportCondition: z.string().default(""),
      asOf: z.string().default(""),
      evidenceNote: z.string().default(""),
      selfRentalAllowed: z.boolean().optional(),
    })
    .optional(),
});

export type PartnerSiteSettingsInput = z.infer<typeof partnerSiteSettingsInputSchema>;
export type MessageTemplateInput = z.infer<typeof messageTemplateInputSchema>;
export type UpdateMessageJobInput = z.infer<typeof updateMessageJobInputSchema>;
