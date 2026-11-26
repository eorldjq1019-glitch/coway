import { z } from "zod";
import { PRIVACY_CONSENT_VERSION } from "../shared/privacyConsent.js";
import type { TrackingEventType } from "./db/core";

export const consultationStatuses = ["new", "contacted", "qualified", "closed", "archived"] as const;
export const contactMethods = ["전화", "문자 메시지", "카카오톡"] as const;

export const consultationInputSchema = z.object({
  name: z.string().trim().min(2, "이름은 2자 이상 입력해 주세요.").max(40),
  phone: z.string().trim().regex(/^[0-9+\-()\s]{9,20}$/, "연락처 형식을 확인해 주세요."),
  preferredTime: z.string().trim().min(1, "상담 희망 시간을 선택해 주세요.").max(80),
  preferredTimeSlot: z.string().trim().max(40).optional(),
  preferredContactMethod: z.enum(contactMethods, { error: "선호 연락 방법을 선택해 주세요." }),
  preferredDays: z.string().trim().max(160).optional(),
  referralCode: z.string().trim().max(32).optional(),
  utmSource: z.string().trim().max(120).optional(),
  utmMedium: z.string().trim().max(120).optional(),
  utmCampaign: z.string().trim().max(120).optional(),
  utmContent: z.string().trim().max(120).optional(),
  consent: z.literal(true, { error: "개인정보 수집 및 이용에 동의해 주세요." }),
  consentVersion: z
    .string()
    .trim()
    .max(32)
    .optional()
    .refine((v) => v === undefined || v === "" || v === PRIVACY_CONSENT_VERSION, "동의 문구가 갱신되었습니다. 새로고침 후 다시 신청해 주세요."),
  marketingConsent: z.boolean().default(false),
  nightConsent: z.boolean().default(false),
  website: z.string().max(120).optional(),
  idempotencyKey: z.string().uuid(),
  // /v3 정수기 렌탈 랜딩: 고객 렌탈 상담(source home_tour)으로 접수. 관심상품·메모는 관리자 '접수 정보'에 보인다
  kind: z.literal("rental").optional(),
  interestCategories: z.array(z.string().trim().min(1).max(20)).max(6).optional(),
  note: z.string().trim().max(120).optional(),
});

export const trackingEventSchema = z.object({
  eventType: z.enum(["page_view", "cta_click", "form_started", "form_submitted", "kakao_click", "referral_visit", "share_click"]).transform((val) => val as TrackingEventType),
  path: z.string().trim().max(255),
  visitorId: z.string().trim().min(8).max(80),
  referralCode: z.string().trim().max(32).optional().transform((v) => (v && /^[A-Za-z0-9_-]{3,32}$/.test(v) ? v.toUpperCase() : undefined)),
  utmSource: z.string().trim().max(120).optional(),
  utmMedium: z.string().trim().max(120).optional(),
  utmCampaign: z.string().trim().max(120).optional(),
});

export const referralCodeInputSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/, "3~32자의 영문 대문자·숫자·밑줄·하이픈만 사용할 수 있어요."),
  label: z.string().trim().min(2).max(80),
  ownerName: z.string().trim().max(80).optional(),
});

export const consultationStatusSchema = z.enum(consultationStatuses);

export const leadPrioritySchema = z.enum(["low", "normal", "high", "urgent"]);
export const leadResultSchema = z.enum(["상담 예정", "관심 있음", "보류", "관심 없음", "전환 완료"]);
export const contentTypeSchema = z.enum(["education", "resource", "notice", "event", "region", "product", "comparison", "faq", "testimonial"]);

export const leadUpdateSchema = z.object({
  id: z.string().min(1),
  status: consultationStatusSchema.optional(),
  priority: leadPrioritySchema.optional(),
  resultType: leadResultSchema.nullable().optional(),
  assignedToUserId: z.string().nullable().optional(),
  nextFollowUpAt: z.date().nullable().optional(),
  preferredDays: z.string().trim().max(160).nullable().optional(),
});

export const contentInputSchema = z.object({
  id: z.string().optional(),
  contentType: contentTypeSchema,
  locale: z.string().trim().min(2).max(8).default("ko"),
  title: z.string().trim().min(2).max(160),
  summary: z.string().trim().max(2000).optional(),
  body: z.string().trim().max(20000).optional(),
  tags: z.string().trim().max(500).optional(),
  region: z.string().trim().max(80).optional(),
  resourceUrl: z.string().trim().url().optional(),
  eventStartsAt: z.date().nullable().optional(),
  eventEndsAt: z.date().nullable().optional(),
  published: z.boolean(),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  category: z.string().trim().max(80).optional(),
  asOf: z.string().trim().max(20).optional(),
  consentRecordedAt: z.date().nullable().optional(),
  role: z.string().trim().max(80).optional(),
  name: z.string().trim().max(80).optional(),
  quote: z.string().trim().max(2000).optional(),
  question: z.string().trim().max(300).optional(),
  answer: z.string().trim().max(2000).optional(),
});

export const campaignInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,80}$/),
  headline: z.string().trim().min(2).max(180),
  subheadline: z.string().trim().max(1000).optional(),
  referralCode: z.string().trim().max(32).optional(),
  utmCampaign: z.string().trim().max(120).optional(),
  spendKrw: z.number().int().min(0).max(2_000_000_000),
  enabled: z.boolean(),
});

export const messageTemplateInputSchema = z.object({
  templateKey: z.string().trim().regex(/^[a-z_]{3,48}$/),
  name: z.string().trim().min(2).max(100),
  channel: z.enum(["sms", "kakao"]),
  body: z.string().trim().min(4).max(2000),
  enabled: z.boolean(),
});

export const recruitingClaimsSchema = z.object({
  supportMaxAmount: z.number().nullable(),
  supportCondition: z.string(),
  asOf: z.string(),
  evidenceNote: z.string().optional(),
  selfRentalAllowed: z.boolean().optional(),
});
export type RecruitingClaims = z.infer<typeof recruitingClaimsSchema>;

export const businessInfoSchema = z.object({
  companyName: z.string().optional(),
  ceoName: z.string().optional(),
  bizNumber: z.string().optional(),
  mailOrderNumber: z.string().optional(),
  address: z.string().optional(),
  csPhone: z.string().optional(),
  email: z.string().optional(),
});
export type BusinessInfo = z.infer<typeof businessInfoSchema>;

export const commissionConfigSchema = z.object({
  perUnitKrw: z.number().nullable(),
  byCategory: z.record(z.string(), z.number()).optional(),
  withholdingRate: z.number().default(0.033),
  asOf: z.string(),
});
export type CommissionConfig = z.infer<typeof commissionConfigSchema>;


