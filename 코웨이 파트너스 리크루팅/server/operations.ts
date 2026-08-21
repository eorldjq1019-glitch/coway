import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import {
  appNotifications,
  campaigns,
  consultationEvents,
  consultationNotes,
  consultations,
  contentItems,
  leadSurveys,
  messageJobs,
  messageTemplates,
  onboardingProgress,
  trackingEvents,
  users,
} from "../drizzle/schema";
import { getDb } from "./db";

export const leadStatuses = ["new", "contacted", "qualified", "closed", "archived"] as const;
export const leadPriorities = ["low", "normal", "high", "urgent"] as const;
export const resultTypes = ["상담 예정", "관심 있음", "보류", "관심 없음", "전환 완료"] as const;
export const contentTypes = ["education", "resource", "notice", "event", "region", "product", "comparison"] as const;

type LeadStatus = (typeof leadStatuses)[number];
type LeadPriority = (typeof leadPriorities)[number];
type ContentType = (typeof contentTypes)[number];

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

export const defaultTemplates = [
  { templateKey: "thank_you", name: "접수 감사 안내", channel: "sms" as const, body: "[코웨이 파트너스] {{name}}님, 상담 신청이 접수되었습니다. 희망하신 {{time}}에 안내드리겠습니다." },
  { templateKey: "reminder", name: "상담 전 리마인드", channel: "sms" as const, body: "[코웨이 파트너스] {{name}}님, 곧 상담 안내를 드릴 예정입니다. 편안한 시간에 연락을 확인해 주세요." },
  { templateKey: "no_response", name: "부재중 후속 안내", channel: "sms" as const, body: "[코웨이 파트너스] {{name}}님께 상담 안내를 드렸습니다. 편하실 때 답장 또는 재신청해 주세요." },
];

export async function ensureMessageTemplates() {
  const db = await getDb();
  if (!db) return [];
  for (const template of defaultTemplates) {
    await db.insert(messageTemplates).values(template).onDuplicateKeyUpdate({ set: { name: template.name, body: template.body } });
  }
  return db.select().from(messageTemplates).orderBy(asc(messageTemplates.name));
}

export async function listMessageTemplates() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(messageTemplates).orderBy(asc(messageTemplates.name));
}

export async function upsertMessageTemplate(input: { templateKey: string; name: string; channel: "sms" | "kakao"; body: string; enabled: boolean }) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  await db.insert(messageTemplates).values(input).onDuplicateKeyUpdate({ set: { name: input.name, channel: input.channel, body: input.body, enabled: input.enabled } });
}

export function renderMessageTemplate(body: string, lead: { name: string; preferredTimeSlot: string | null; preferredTime: string }) {
  return body.replaceAll("{{name}}", lead.name).replaceAll("{{time}}", lead.preferredTimeSlot ?? lead.preferredTime);
}

export function getAutomationSchedule(templateKey: string, now: Date) {
  const offsets: Record<string, number> = { thank_you: 0, reminder: 60 * 60 * 1000, no_response: 24 * 60 * 60 * 1000 };
  return new Date(now.getTime() + (offsets[templateKey] ?? 0));
}

export async function queueLeadAutomations(consultationId: number) {
  const db = await getDb();
  if (!db) return;
  const lead = (await db.select().from(consultations).where(eq(consultations.id, consultationId)).limit(1))[0];
  if (!lead) return;
  const templates = await ensureMessageTemplates();
  const now = new Date();
  const allowedTemplates = new Set(["thank_you", "reminder", "no_response"]);
  for (const template of templates.filter((item) => item.enabled && allowedTemplates.has(item.templateKey))) {
    const scheduledAt = getAutomationSchedule(template.templateKey, now);
    await db.insert(messageJobs).values({
      consultationId,
      templateKey: template.templateKey,
      channel: lead.preferredContactMethod === "카카오톡" ? "kakao" : template.channel,
      recipient: lead.phone,
      body: renderMessageTemplate(template.body, lead),
      scheduledAt,
      status: "scheduled",
    });
  }
  await db.insert(consultationEvents).values({ consultationId, eventType: "automations_queued", detail: "감사·리마인드·부재중 후속 발송이 준비되었습니다." });
}

export async function listMessageQueue(limit = 250) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ id: messageJobs.id, consultationId: messageJobs.consultationId, recipient: messageJobs.recipient, templateKey: messageJobs.templateKey, channel: messageJobs.channel, body: messageJobs.body, scheduledAt: messageJobs.scheduledAt, status: messageJobs.status, attemptCount: messageJobs.attemptCount, lastError: messageJobs.lastError, leadName: consultations.name })
    .from(messageJobs).leftJoin(consultations, eq(messageJobs.consultationId, consultations.id)).orderBy(asc(messageJobs.scheduledAt)).limit(limit);
}

export async function updateMessageJobStatus(id: number, status: "draft" | "scheduled" | "ready" | "sent" | "failed" | "cancelled", error?: string) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  await db.update(messageJobs).set({ status, lastError: error ?? null, sentAt: status === "sent" ? new Date() : null, attemptCount: sql`${messageJobs.attemptCount} + 1` }).where(eq(messageJobs.id, id));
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

export async function listContent(type?: ContentType, locale = "ko", publishedOnly = false) {
  const db = await getDb();
  if (!db) return [];
  const filters = [eq(contentItems.locale, locale)];
  if (type) filters.push(eq(contentItems.contentType, type));
  if (publishedOnly) filters.push(eq(contentItems.published, true));
  return db.select().from(contentItems).where(and(...filters)).orderBy(asc(contentItems.sortOrder), desc(contentItems.createdAt));
}

export async function upsertContent(input: { id?: number; contentType: ContentType; locale: string; title: string; summary?: string; body?: string; tags?: string; region?: string; resourceUrl?: string; eventStartsAt?: Date | null; eventEndsAt?: Date | null; published: boolean; sortOrder?: number }) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  if (input.id) {
    const { id, ...values } = input;
    await db.update(contentItems).set(values).where(eq(contentItems.id, id));
    return id;
  }
  const result = await db.insert(contentItems).values(input);
  return Number(result[0].insertId);
}

export async function listCampaigns() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(campaigns).orderBy(desc(campaigns.createdAt));
}

export async function getCampaign(slug: string) {
  const db = await getDb();
  if (!db) return null;
  return (await db.select().from(campaigns).where(and(eq(campaigns.slug, slug), eq(campaigns.enabled, true))).limit(1))[0] ?? null;
}

export async function upsertCampaign(input: { id?: number; name: string; slug: string; headline: string; subheadline?: string; referralCode?: string; utmCampaign?: string; spendKrw: number; enabled: boolean }) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  if (input.id) {
    const { id, ...values } = input;
    await db.update(campaigns).set(values).where(eq(campaigns.id, id));
    return id;
  }
  const result = await db.insert(campaigns).values(input);
  return Number(result[0].insertId);
}

export async function listAppNotifications(role: "agent" | "manager" | "admin") {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(appNotifications).where(and(eq(appNotifications.targetRole, role), eq(appNotifications.isRead, false))).orderBy(desc(appNotifications.createdAt)).limit(50);
}

export async function createAppNotification(input: { targetRole: "agent" | "manager" | "admin"; type: string; title: string; body?: string; actionUrl?: string }) {
  const db = await getDb();
  if (!db) return;
  await db.insert(appNotifications).values(input);
}

export async function markAppNotificationRead(id: number) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  await db.update(appNotifications).set({ isRead: true }).where(eq(appNotifications.id, id));
}

export async function getAdvancedAnalytics() {
  const db = await getDb();
  if (!db) return { statuses: [], channels: [], campaigns: [], funnels: [], channelsBySource: [] };
  const [statuses, channels, campaignRows, trackingRows] = await Promise.all([
    db.select({ key: consultations.status, total: sql<number>`count(*)` }).from(consultations).groupBy(consultations.status),
    db.select({ key: consultations.preferredContactMethod, total: sql<number>`count(*)` }).from(consultations).groupBy(consultations.preferredContactMethod),
    db.select({ id: campaigns.id, name: campaigns.name, slug: campaigns.slug, spendKrw: campaigns.spendKrw, utmCampaign: campaigns.utmCampaign, referralCode: campaigns.referralCode }).from(campaigns),
    db.select({ referralCode: trackingEvents.referralCode, utmSource: trackingEvents.utmSource, eventType: trackingEvents.eventType, total: sql<number>`count(*)` }).from(trackingEvents).groupBy(trackingEvents.referralCode, trackingEvents.utmSource, trackingEvents.eventType),
  ]);
  const campaignStats = await Promise.all(campaignRows.map(async (campaign) => {
    const filters = [];
    if (campaign.utmCampaign) filters.push(eq(consultations.utmCampaign, campaign.utmCampaign));
    if (campaign.referralCode) filters.push(eq(consultations.referralCode, campaign.referralCode));
    const result = filters.length ? await db.select({ leads: sql<number>`count(*)`, completed: sql<number>`sum(case when ${consultations.status} = 'closed' then 1 else 0 end)` }).from(consultations).where(filters.length === 1 ? filters[0] : sql`(${filters[0]}) OR (${filters[1]})`) : [{ leads: 0, completed: 0 }];
    return { ...campaign, leads: Number(result[0]?.leads ?? 0), completed: Number(result[0]?.completed ?? 0) };
  }));
  const funnelMap = new Map<string, { key: string; visits: number; ctaClicks: number; formStarts: number; submitted: number }>();
  const sourceMap = new Map<string, { key: string; visits: number; ctaClicks: number; formStarts: number; submitted: number }>();
  for (const row of trackingRows) {
    const key = row.referralCode || "직접 유입";
    const source = row.utmSource || "직접 유입";
    const target = funnelMap.get(key) ?? { key, visits: 0, ctaClicks: 0, formStarts: 0, submitted: 0 };
    const sourceTarget = sourceMap.get(source) ?? { key: source, visits: 0, ctaClicks: 0, formStarts: 0, submitted: 0 };
    const count = Number(row.total);
    if (row.eventType === "page_view" || row.eventType === "referral_visit") { target.visits += count; sourceTarget.visits += count; }
    if (row.eventType === "cta_click") { target.ctaClicks += count; sourceTarget.ctaClicks += count; }
    if (row.eventType === "form_started") { target.formStarts += count; sourceTarget.formStarts += count; }
    if (row.eventType === "form_submitted") { target.submitted += count; sourceTarget.submitted += count; }
    funnelMap.set(key, target); sourceMap.set(source, sourceTarget);
  }
  return { statuses: statuses.map((row) => ({ key: row.key, total: Number(row.total) })), channels: channels.map((row) => ({ key: row.key, total: Number(row.total) })), campaigns: campaignStats, funnels: Array.from(funnelMap.values()), channelsBySource: Array.from(sourceMap.values()) };
}
