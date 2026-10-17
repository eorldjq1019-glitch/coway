import { z } from "zod";

export const HOME_BENEFITS_KEY = "home_benefits";
export const SITE_VERIFICATION_KEY = "site_verification";

export const homeBenefitItemSchema = z.object({
  title: z.string().min(1).max(20),
  desc: z.string().min(1).max(60),
  enabled: z.boolean(),
}).strict();

export const homeBenefitsSchema = z.object({
  items: z.array(homeBenefitItemSchema).length(3),
}).strict();

export type HomeBenefitItem = z.infer<typeof homeBenefitItemSchema>;
export type HomeBenefitsConfig = z.infer<typeof homeBenefitsSchema>;

export function parseHomeBenefits(valueJson: unknown): HomeBenefitItem[] | null {
  const result = homeBenefitsSchema.safeParse(valueJson);
  if (!result.success) return null;
  return result.data.items;
}

export const GOOGLE_VERIFICATION_FILE_REGEX = /^google[0-9a-f]{8,64}\.html$/;
export const NAVER_VERIFICATION_FILE_REGEX = /^naver[0-9a-f]{8,64}\.html$/;

export const siteVerificationSchema = z.object({
  google: z.string().regex(GOOGLE_VERIFICATION_FILE_REGEX).optional(),
  naver: z.string().regex(NAVER_VERIFICATION_FILE_REGEX).optional(),
}).strict();

export type SiteVerificationConfig = z.infer<typeof siteVerificationSchema>;

export function extractVerificationFileName(input: string): string {
  if (!input || typeof input !== "string") return "";
  const trimmed = input.trim();
  const withoutQuery = trimmed.replace(/[?#].*$/, "");
  const parts = withoutQuery.split(/[/\\]/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : "";
}

export const DEFAULT_HOME_BENEFITS: HomeBenefitsConfig = {
  items: [
    { title: "부담 DOWN", desc: "초기 등록비·설치비 부담 없이 시작", enabled: false },
    { title: "제휴카드 할인", desc: "전월 실적에 따른 매월 청구 할인", enabled: true },
    { title: "공식 특별 사은품", desc: "정품 사은품 및 추가 혜택 제공", enabled: true },
  ],
};
