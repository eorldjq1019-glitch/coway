import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import {
  consultationEvents,
  consultationNotes,
  consultations,
  leadSurveys,
  messageJobs,
  onboardingProgress,
  users,
} from "../drizzle/schema.js";
import { getDb } from "./db.js";

export * from "./analytics.js";
export * from "./templates.js";

export const leadStatuses = ["new", "contacted", "qualified", "closed", "archived"] as const;
export const leadPriorities = ["low", "normal", "high", "urgent"] as const;
export const resultTypes = ["상담 예정", "관심 있음", "보류", "관심 없음", "전환 완료"] as const;

export type LeadStatus = (typeof leadStatuses)[number];
export type LeadPriority = (typeof leadPriorities)[number];

export async function listStaffUsers() {
  const db = await getDb();
  if (!db) return [];
  return db.select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users).where(inArray(users.role, ["agent", "manager", "admin"])).orderBy(asc(users.name));
}

export async function listAllUsersForAdmin() {
  const db = await getDb();
  if (!db) return [];
  return db.select({ id: users.id, name: users.name, email: users.email, role: users.role, lastSignedIn: users.lastSignedIn }).from(users).orderBy(desc(users.lastSignedIn));
}

export async function setUserRole(userId: number, role: "user" | "agent" | "manager" | "admin") {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  await db.update(users).set({ role }).where(eq(users.id, userId));
}

export async function listOperationsLeads(limit = 250) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select({
    id: consultations.id,
    name: consultations.name,
    phone: consultations.phone,
    status: consultations.status,
    priority: consultations.priority,
    resultType: consultations.resultType,
    preferredTime: consultations.preferredTime,
    preferredTimeSlot: consultations.preferredTimeSlot,
    preferredContactMethod: consultations.preferredContactMethod,
    preferredDays: consultations.preferredDays,
    assignedToUserId: consultations.assignedToUserId,
    assigneeName: users.name,
    referralCode: consultations.referralCode,
    utmSource: consultations.utmSource,
    utmMedium: consultations.utmMedium,
    utmCampaign: consultations.utmCampaign,
    nextFollowUpAt: consultations.nextFollowUpAt,
    noResponseCount: consultations.noResponseCount,
    createdAt: consultations.createdAt,
  }).from(consultations).leftJoin(users, eq(consultations.assignedToUserId, users.id)).orderBy(desc(consultations.createdAt)).limit(limit);
  const phoneCounts = new Map<string, number>();
  rows.forEach((lead) => phoneCounts.set(lead.phone, (phoneCounts.get(lead.phone) ?? 0) + 1));
  return rows.map((lead) => ({ ...lead, duplicateCount: phoneCounts.get(lead.phone) ?? 1 }));
}

export async function getOperationsLead(id: number) {
  const db = await getDb();
  if (!db) return null;
  const lead = (await db.select().from(consultations).where(eq(consultations.id, id)).limit(1))[0] ?? null;
  if (!lead) return null;
  const [notes, events, jobs] = await Promise.all([
    db.select({ id: consultationNotes.id, body: consultationNotes.body, createdAt: consultationNotes.createdAt, authorName: users.name })
      .from(consultationNotes).leftJoin(users, eq(consultationNotes.authorUserId, users.id)).where(eq(consultationNotes.consultationId, id)).orderBy(desc(consultationNotes.createdAt)),
    db.select().from(consultationEvents).where(eq(consultationEvents.consultationId, id)).orderBy(desc(consultationEvents.createdAt)),
    db.select().from(messageJobs).where(eq(messageJobs.consultationId, id)).orderBy(desc(messageJobs.createdAt)),
  ]);
  return { lead, notes, events, jobs };
}

export async function updateOperationsLead(input: { id: number; status?: LeadStatus; priority?: LeadPriority; resultType?: string | null; assignedToUserId?: number | null; nextFollowUpAt?: Date | null; preferredDays?: string | null }, actorUserId: number) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  const update: Record<string, unknown> = {};
  if (input.status) update.status = input.status;
  if (input.priority) update.priority = input.priority;
  if (input.resultType !== undefined) update.resultType = input.resultType;
  if (input.assignedToUserId !== undefined) update.assignedToUserId = input.assignedToUserId;
  if (input.nextFollowUpAt !== undefined) update.nextFollowUpAt = input.nextFollowUpAt;
  if (input.preferredDays !== undefined) update.preferredDays = input.preferredDays;
  if (Object.keys(update).length) await db.update(consultations).set(update).where(eq(consultations.id, input.id));
  await db.insert(consultationEvents).values({ consultationId: input.id, actorUserId, eventType: "lead_updated", detail: JSON.stringify(update) });
  return getOperationsLead(input.id);
}

export async function addOperationsNote(consultationId: number, authorUserId: number, body: string) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  await db.insert(consultationNotes).values({ consultationId, authorUserId, body });
  await db.insert(consultationEvents).values({ consultationId, actorUserId: authorUserId, eventType: "note_added", detail: body.slice(0, 140) });
}

export async function getCustomerPortal(customerToken: string) {
  const db = await getDb();
  if (!db) return null;
  const lead = (await db.select({ id: consultations.id, status: consultations.status, priority: consultations.priority, preferredTime: consultations.preferredTime, preferredTimeSlot: consultations.preferredTimeSlot, preferredContactMethod: consultations.preferredContactMethod, nextFollowUpAt: consultations.nextFollowUpAt, createdAt: consultations.createdAt, assigneeName: users.name }).from(consultations).leftJoin(users, eq(consultations.assignedToUserId, users.id)).where(eq(consultations.customerToken, customerToken)).limit(1))[0];
  if (!lead) return null;
  const progress = await db.select({ taskKey: onboardingProgress.taskKey, completedAt: onboardingProgress.completedAt }).from(onboardingProgress).where(eq(onboardingProgress.consultationId, lead.id));
  return { lead, progress };
}

export async function createLeadSurvey(consultationId: number) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  const accessToken = randomUUID();
  await db.insert(leadSurveys).values({ consultationId, accessToken });
  return accessToken;
}

export async function getLeadSurvey(accessToken: string) {
  const db = await getDb();
  if (!db) return null;
  return (await db.select().from(leadSurveys).where(eq(leadSurveys.accessToken, accessToken)).limit(1))[0] ?? null;
}

export async function submitLeadSurvey(accessToken: string, score: number, feedback?: string) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  await db.update(leadSurveys).set({ score, feedback: feedback ?? null, submittedAt: new Date() }).where(eq(leadSurveys.accessToken, accessToken));
}

export const onboardingTasks = [
  { key: "profile", title: "파트너스 활동 기본 정보 확인" },
  { key: "education", title: "필수 온라인 교육 수강" },
  { key: "app", title: "파트너스 전용 앱 설치" },
  { key: "first-share", title: "첫 추천 링크 공유" },
];

export async function toggleOnboardingTask(consultationId: number, taskKey: string, completed: boolean) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  const existing = (await db.select().from(onboardingProgress).where(and(eq(onboardingProgress.consultationId, consultationId), eq(onboardingProgress.taskKey, taskKey))).limit(1))[0];
  if (existing) await db.update(onboardingProgress).set({ completedAt: completed ? new Date() : null }).where(eq(onboardingProgress.id, existing.id));
  else await db.insert(onboardingProgress).values({ consultationId, taskKey, completedAt: completed ? new Date() : null });
}