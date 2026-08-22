import { asc, eq, sql } from "drizzle-orm";
import { consultations, messageJobs, messageTemplates, consultationEvents } from "../drizzle/schema.js";
import { getDb } from "./db.js";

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