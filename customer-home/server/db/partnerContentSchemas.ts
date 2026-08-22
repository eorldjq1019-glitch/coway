import { z } from "zod";

export const contentTypes = [
  "education",
  "resource",
  "notice",
  "event",
  "region",
  "product",
  "comparison",
] as const;

export type ContentType = (typeof contentTypes)[number];

export type ContentItem = {
  id: string;
  contentType: ContentType;
  locale: string;
  title: string;
  summary?: string | null;
  body?: string | null;
  tags?: string | null;
  region?: string | null;
  resourceUrl?: string | null;
  eventStartsAt?: Date | null;
  eventEndsAt?: Date | null;
  published: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
};

export type Campaign = {
  id: string;
  name: string;
  slug: string;
  headline: string;
  subheadline?: string | null;
  referralCode?: string | null;
  utmCampaign?: string | null;
  spendKrw: number;
  enabled: boolean;
  createdAt: Date;
  updatedAt?: Date;
};

export const contentTypeSchema = z.enum([
  "education",
  "resource",
  "notice",
  "event",
  "region",
  "product",
  "comparison",
]);

export const contentInputSchema = z.object({
  id: z.string().optional(),
  contentType: contentTypeSchema,
  locale: z.string().trim().min(2).max(8).default("ko"),
  title: z.string().trim().min(2, "제목은 2자 이상 입력해 주세요.").max(160),
  summary: z.string().trim().max(2000).optional(),
  body: z.string().trim().max(20000).optional(),
  tags: z.string().trim().max(500).optional(),
  region: z.string().trim().max(80).optional(),
  resourceUrl: z.string().trim().url("유효한 URL을 입력해 주세요.").or(z.literal("")).optional(),
  eventStartsAt: z.date().nullable().optional(),
  eventEndsAt: z.date().nullable().optional(),
  published: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(9999).default(0),
});

export const campaignInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "캠페인명은 2자 이상 입력해 주세요.").max(100),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,80}$/, "슬러그는 3~80자의 영문 소문자, 숫자, 하이픈만 사용할 수 있습니다."),
  headline: z.string().trim().min(2, "헤드라인을 2자 이상 입력해 주세요.").max(180),
  subheadline: z.string().trim().max(1000).optional(),
  referralCode: z.string().trim().max(32).optional(),
  utmCampaign: z.string().trim().max(120).optional(),
  spendKrw: z.number().int().min(0).max(2_000_000_000).default(0),
  enabled: z.boolean().default(true),
});
