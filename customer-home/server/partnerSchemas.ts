import { z } from "zod";

export const messageChannels = ["sms", "kakao"] as const;
export const messageChannelSchema = z.enum(messageChannels);
export type MessageChannel = (typeof messageChannels)[number];

export const messageJobStatuses = [
  "draft",
  "scheduled",
  "ready",
  "sending",
  "sent",
  "failed",
  "cancelled",
  "unknown",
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

export const commissionSchema = z.object({
  perUnitKrw: z.number().int().nonnegative().nullable(),
  byCategory: z
    .record(
      z.enum([
        "정수기",
        "공기청정기",
        "비데",
        "연수기",
        "매트리스",
        "의류청정기",
        "전기레인지",
        "안마의자",
        "가습기",
        "제습기",
        "에어컨",
        "음식물처리기",
        "원바디",
        "안마베드",
        "침대프레임",
      ]),
      z.number().int().nonnegative()
    )
    .optional(),
  withholdingRate: z.number().default(0.033),
  asOf: z.string().regex(/^\d{4}-\d{2}$/, "YYYY-MM 형식이어야 합니다"),
});
export type CommissionConfig = z.infer<typeof commissionSchema>;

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
  commission: commissionSchema.nullable().optional(),
  heroEyebrow: z.string().trim().max(40, "40자 이하로 입력해 주세요.").optional(),
  heroHeadline: z
    .string()
    .trim()
    .max(40, "40자 이하로 입력해 주세요.")
    .refine((val) => (val.match(/\n/g) || []).length <= 2, "줄바꿈은 최대 2개까지 허용됩니다.")
    .refine((val) => !/[\x00-\x08\x0b-\x1f\x7f]/.test(val), "제어 문자는 포함할 수 없습니다.")
    .optional(),
  heroStatLine: z.string().trim().max(80, "80자 이하로 입력해 주세요.").optional(),
  applyLockedWeekdays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  applyContactMethods: z
    .array(z.enum(["전화", "문자 메시지", "카카오톡"]))
    .min(1, "연락 방법은 최소 1개를 켜 두어야 합니다")
    .max(3)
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
