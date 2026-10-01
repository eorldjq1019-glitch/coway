import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { MESSAGE_TEMPLATES, CONSULTATIONS, MESSAGE_JOBS, CONSULTATION_EVENTS } from "../../shared/collections.js";
import { decryptLeadField, encryptLeadField } from "./leadCrypto.js";

export type MessageChannel = "sms" | "kakao";
export type MessageJobStatus = "draft" | "scheduled" | "ready" | "sent" | "failed" | "cancelled";

export type MessageTemplate = {
  id: string; templateKey: string; name: string; channel: MessageChannel;
  body: string; enabled: boolean; createdAt: Date; updatedAt: Date;
};

export type MessageJob = {
  id: string; consultationId: string; templateKey: string; channel: MessageChannel;
  recipient: string; body: string; scheduledAt?: Date | null; status: MessageJobStatus;
  attemptCount: number; lastError?: string | null; sentAt?: Date | null; createdAt: Date;
};

export const defaultTemplates = [
  { templateKey: "thank_you", name: "접수 감사 안내", channel: "sms" as const, body: "[코웨이 더좋은 공식대리점] {{name}}님, 상담 신청이 접수되었습니다. 희망하신 {{time}}에 안내드리겠습니다." },
  { templateKey: "reminder", name: "상담 전 리마인드", channel: "sms" as const, body: "[코웨이 더좋은 공식대리점] {{name}}님, 곧 상담 안내를 드릴 예정입니다. 편안한 시간에 연락을 확인해 주세요." },
  { templateKey: "no_response", name: "부재중 후속 안내", channel: "sms" as const, body: "[코웨이 더좋은 공식대리점] {{name}}님께 상담 안내를 드렸습니다. 편하실 때 답장 또는 재신청해 주세요." },
];

function toFirestoreDoc<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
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

function fromFirestoreDoc<T>(doc: FirebaseFirestore.DocumentSnapshot): T {
  const data = doc.data() ?? {};
  const convert = (val: unknown): unknown => {
    if (!val) return val;
    if (val instanceof Timestamp || typeof (val as { toDate?: unknown }).toDate === "function") return (val as Timestamp).toDate();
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

export async function listMessageTemplates(): Promise<MessageTemplate[]> {
  const snapshot = await firestore.collection(MESSAGE_TEMPLATES).orderBy("name", "asc").get();
  return snapshot.docs.map((doc) => fromFirestoreDoc<MessageTemplate>(doc));
}

export async function ensureMessageTemplates(): Promise<MessageTemplate[]> {
  const now = new Date();
  const collectionRef = firestore.collection(MESSAGE_TEMPLATES);
  for (const template of defaultTemplates) {
    const snap = await collectionRef.where("templateKey", "==", template.templateKey).limit(1).get();
    const doc = snap.docs[0];
    if (!doc) {
      await collectionRef.add(toFirestoreDoc({
        templateKey: template.templateKey, name: template.name, channel: template.channel,
        body: template.body, enabled: true, createdAt: now, updatedAt: now,
      }));
    }
  }
  return listMessageTemplates();
}

export async function upsertMessageTemplate(input: {
  templateKey: string; name: string; channel: MessageChannel; body: string; enabled: boolean;
}): Promise<void> {
  const collectionRef = firestore.collection(MESSAGE_TEMPLATES);
  const snap = await collectionRef.where("templateKey", "==", input.templateKey).limit(1).get();
  const now = new Date();
  const doc = snap.docs[0];
  if (doc) {
    await doc.ref.update({
      name: input.name, channel: input.channel, body: input.body, enabled: input.enabled,
      updatedAt: Timestamp.fromDate(now),
    });
  } else {
    await collectionRef.add(toFirestoreDoc({
      templateKey: input.templateKey, name: input.name, channel: input.channel,
      body: input.body, enabled: input.enabled, createdAt: now, updatedAt: now,
    }));
  }
}

export function renderMessageTemplate(body: string, lead: { name: string; preferredTimeSlot?: string | null; preferredTime: string }): string {
  return body.replaceAll("{{name}}", lead.name).replaceAll("{{time}}", lead.preferredTimeSlot ?? lead.preferredTime);
}

export function getAutomationSchedule(templateKey: string, now: Date): Date {
  const offsets: Record<string, number> = { thank_you: 0, reminder: 60 * 60 * 1000, no_response: 24 * 60 * 60 * 1000 };
  return new Date(now.getTime() + (offsets[templateKey] ?? 0));
}

export async function queueLeadAutomations(consultationId: string | number): Promise<void> {
  const leadId = String(consultationId);
  const leadDoc = await firestore.collection(CONSULTATIONS).doc(leadId).get();
  if (!leadDoc.exists) return;
  const lead = fromFirestoreDoc<{
    name: string; phone: string; preferredTime: string; preferredTimeSlot?: string | null; preferredContactMethod?: string;
  }>(leadDoc);
  if (!lead) return;

  const name = decryptLeadField(lead.name);
  const phone = decryptLeadField(lead.phone);

  const templates = await ensureMessageTemplates();
  const now = new Date();
  const allowedTemplates = new Set(["thank_you", "reminder", "no_response"]);
  let createdCount = 0;

  for (const template of templates.filter((item) => item.enabled && allowedTemplates.has(item.templateKey))) {
    const scheduledAt = getAutomationSchedule(template.templateKey, now);
    const jobRef = firestore.collection(MESSAGE_JOBS).doc(`${leadId}_${template.templateKey}`);
    const jobData = toFirestoreDoc({
      consultationId: leadId, templateKey: template.templateKey,
      channel: lead.preferredContactMethod === "카카오톡" ? "kakao" : template.channel,
      recipient: encryptLeadField(phone), body: encryptLeadField(renderMessageTemplate(template.body, { ...lead, name })),
      scheduledAt, status: "scheduled", attemptCount: 0, lastError: null, sentAt: null, createdAt: now,
    });
    const created = await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(jobRef);
      if (snap.exists) return false;
      tx.create(jobRef, jobData);
      return true;
    });
    if (created) createdCount++;
  }
  if (createdCount > 0) {
    await firestore.collection(CONSULTATION_EVENTS).add(toFirestoreDoc({
      consultationId: leadId, eventType: "automations_queued",
      detail: "감사·리마인드·부재중 후속 발송이 준비되었습니다.", createdAt: now,
    }));
  }
}

export async function listMessageQueue(limit = 250) {
  const snap = await firestore.collection(MESSAGE_JOBS).orderBy("scheduledAt", "asc").limit(limit).get();
  const jobs = snap.docs.map((doc) => fromFirestoreDoc<MessageJob>(doc));
  if (!jobs.length) return [];

  const consultationIds = Array.from(new Set(jobs.map((j) => j.consultationId).filter(Boolean)));
  const leadNameMap = new Map<string, string>();
  if (consultationIds.length > 0) {
    const refs = consultationIds.map((id) => firestore.collection(CONSULTATIONS).doc(id));
    const leadDocs = await firestore.getAll(...refs);
    for (const doc of leadDocs) {
      if (doc.exists) {
        const data = doc.data();
        if (data && typeof data.name === "string") leadNameMap.set(doc.id, data.name);
      }
    }
  }

  return jobs.map((job) => ({
    id: job.id, consultationId: job.consultationId, recipient: job.recipient,
    templateKey: job.templateKey, channel: job.channel, body: job.body,
    scheduledAt: job.scheduledAt ?? null, status: job.status,
    attemptCount: job.attemptCount ?? 0, lastError: job.lastError ?? null,
    leadName: leadNameMap.get(job.consultationId) ?? null,
  }));
}

export async function updateMessageJobStatus(
  id: string | number, status: MessageJobStatus, error?: string,
): Promise<void> {
  const jobId = String(id);
  const docRef = firestore.collection(MESSAGE_JOBS).doc(jobId);
  const docSnap = await docRef.get();
  if (!docSnap.exists) throw new Error("메시지 작업을 찾을 수 없습니다.");
  const updateData: Record<string, unknown> = {
    status, lastError: error ?? null, attemptCount: FieldValue.increment(1),
  };
  if (status === "sent") updateData.sentAt = Timestamp.fromDate(new Date());
  await docRef.update(updateData);
}
