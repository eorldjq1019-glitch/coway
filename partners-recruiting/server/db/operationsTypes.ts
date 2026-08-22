import { Timestamp } from "firebase-admin/firestore";

export const leadStatuses = ["new", "contacted", "qualified", "closed", "archived"] as const;
export const leadPriorities = ["low", "normal", "high", "urgent"] as const;
export const resultTypes = ["상담 예정", "관심 있음", "보류", "관심 없음", "전환 완료"] as const;

export type LeadStatus = (typeof leadStatuses)[number];
export type LeadPriority = (typeof leadPriorities)[number];

export const onboardingTasks = [
  { key: "profile", title: "파트너스 활동 기본 정보 확인" },
  { key: "education", title: "필수 온라인 교육 수강" },
  { key: "app", title: "파트너스 전용 앱 설치" },
  { key: "first-share", title: "첫 추천 링크 공유" },
];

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
