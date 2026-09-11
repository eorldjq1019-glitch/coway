import { Timestamp } from "firebase-admin/firestore";

export const leadStatuses = ["new", "contacted", "qualified", "closed", "archived"] as const;
export const leadPriorities = ["low", "normal", "high", "urgent"] as const;
export const resultTypes = ["상담 예정", "관심 있음", "보류", "관심 없음", "전환 완료"] as const;

export type LeadStatus = (typeof leadStatuses)[number];
export type LeadPriority = (typeof leadPriorities)[number];

export const onboardingTasks = [
  { key: "profile", title: "공식대리점 활동 기본 정보 확인" },
  { key: "education", title: "필수 온라인 교육 수강" },
  { key: "app", title: "공식대리점 전용 앱 설치" },
  { key: "first-share", title: "첫 추천 링크 공유" },
];

export { fromFirestoreDoc } from "./core.js";
