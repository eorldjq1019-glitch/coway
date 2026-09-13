import { Timestamp } from "firebase-admin/firestore";
import { z } from "zod";

export const leadStatuses = ["new", "contacted", "qualified", "closed", "archived"] as const;
export const leadPriorities = ["low", "normal", "high", "urgent"] as const;
export const resultTypes = ["상담 예정", "관심 있음", "보류", "관심 없음", "전환 완료"] as const;

export type LeadStatus = (typeof leadStatuses)[number];
export type LeadPriority = (typeof leadPriorities)[number];
export type ResultType = (typeof resultTypes)[number];

export const onboardingTasks = [
  { key: "profile", title: "파트너스 활동 기본 정보 확인" },
  { key: "education", title: "필수 온라인 교육 수강" },
  { key: "app", title: "파트너스 전용 앱 설치" },
  { key: "first-share", title: "첫 추천 링크 공유" },
] as const;

export type Consultation = {
  id: string;
  name: string;
  phone: string;
  preferredTime: string;
  preferredTimeSlot?: string | null;
  preferredContactMethod: "전화" | "문자 메시지" | "카카오톡";
  completionToken?: string | null;
  customerToken?: string | null;
  status: LeadStatus;
  priority: LeadPriority;
  partnerApprovalStatus?: "pending" | "approved" | "rejected";
  issuedReferralCode?: string | null;
  resultType?: string | null;
  preferredDays?: string | null;
  assignedToUserId?: string | null;
  lastContactedAt?: Date | null;
  nextFollowUpAt?: Date | null;
  noResponseCount: number;
  referralCode?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  consentAgreedAt?: Date | null;
  consentVersion?: string | null;
  consentTextHash?: string | null;
  createdAt: Date;
  updatedAt?: Date | null;
};

export type ReferralCode = {
  id: string;
  code: string;
  label: string;
  ownerName?: string | null;
  ownerConsultationId?: string | null;
  enabled: boolean;
  createdAt: Date;
  cowaySellerCode?: string | null;
  cowayRegisteredAt?: Date | null;
};

export const consultationStatusSchema = z.enum(leadStatuses);
export const leadPrioritySchema = z.enum(leadPriorities);
export const leadResultSchema = z.enum(resultTypes);

export const leadUpdateSchema = z.object({
  id: z.string().min(1),
  status: consultationStatusSchema.optional(),
  priority: leadPrioritySchema.optional(),
  resultType: leadResultSchema.nullable().optional(),
  assignedToUserId: z.string().nullable().optional(),
  nextFollowUpAt: z.date().nullable().optional(),
  preferredDays: z.string().trim().max(160).nullable().optional(),
});

export const referralCodeInputSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/, "3~32자의 영문 대문자·숫자·밑줄·하이픈만 사용할 수 있어요."),
  label: z.string().trim().min(2).max(80),
  ownerName: z.string().trim().max(80).optional(),
  ownerConsultationId: z.string().trim().optional(),
});

export function toFirestoreDoc<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) continue;
    if (val instanceof Date) result[key] = Timestamp.fromDate(val);
    else if (val !== null && typeof val === "object" && !Array.isArray(val) && !(val instanceof Timestamp)) {
      result[key] = toFirestoreDoc(val as Record<string, unknown>);
    } else result[key] = val;
  }
  return result;
}

export function fromFirestoreDoc<T>(doc: FirebaseFirestore.DocumentSnapshot): T {
  const data = doc.data() ?? {};
  const convert = (val: unknown): unknown => {
    if (!val) return val;
    if (val instanceof Timestamp || typeof (val as { toDate?: unknown }).toDate === "function") {
      return (val as Timestamp).toDate();
    }
    if (Array.isArray(val)) return val.map(convert);
    if (typeof val === "object") {
      const res: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) res[k] = convert(v);
      return res;
    }
    return val;
  };
  return { id: doc.id, ...(convert(data) as Record<string, unknown>) } as T;
}
