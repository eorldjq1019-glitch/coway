import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { consultationDoc } from "./collections.js";
import { ymdKst, hhmmKst } from "../../shared/kst.js";
import type { MessageChannel, MessageJobStatus } from "../partnerSchemas.js";
import { decryptLeadContact, decryptLeadField, encryptLeadField } from "./leadCrypto.js";
import { presentMessageJob } from "./messageJobPresenter.js";
import {
  type MessageJob, type MessageTemplate, defaultTemplates, fromFirestoreDoc,
  getAutomationSchedule, renderMessageTemplate, toFirestoreDoc,
} from "./partnerMessagingTypes.js";

export type { MessageChannel, MessageJobStatus, MessageJob, MessageTemplate };
export { defaultTemplates, renderMessageTemplate, getAutomationSchedule };

export async function listMessageTemplates(): Promise<MessageTemplate[]> {
  const snapshot = await firestore.collection("messageTemplates").orderBy("name", "asc").get();
  return snapshot.docs.map((doc) => fromFirestoreDoc<MessageTemplate>(doc));
}

export async function ensureMessageTemplates(): Promise<MessageTemplate[]> {
  const now = new Date();
  const collectionRef = firestore.collection("messageTemplates");
  for (const template of defaultTemplates) {
    const snap = await collectionRef.where("templateKey", "==", template.templateKey).limit(1).get();
    const doc = snap.docs[0];
    if (!doc) {
      await collectionRef.add(
        toFirestoreDoc({
          templateKey: template.templateKey,
          name: template.name,
          channel: template.channel,
          body: template.body,
          enabled: true,
          createdAt: now,
          updatedAt: now,
        })
      );
    }
  }
  return listMessageTemplates();
}

export async function upsertMessageTemplate(input: {
  templateKey: string;
  name: string;
  channel: MessageChannel;
  body: string;
  enabled: boolean;
}): Promise<void> {
  const collectionRef = firestore.collection("messageTemplates");
  const snap = await collectionRef.where("templateKey", "==", input.templateKey).limit(1).get();
  const now = new Date();
  const doc = snap.docs[0];
  if (doc) {
    await doc.ref.update({
      name: input.name,
      channel: input.channel,
      body: input.body,
      enabled: input.enabled,
      updatedAt: Timestamp.fromDate(now),
    });
  } else {
    await collectionRef.add(
      toFirestoreDoc({
        templateKey: input.templateKey,
        name: input.name,
        channel: input.channel,
        body: input.body,
        enabled: input.enabled,
        createdAt: now,
        updatedAt: now,
      })
    );
  }
}

export async function queueLeadAutomations(consultationId: string | number): Promise<{ createdCount: number; skippedCount: number }> {
  const leadId = String(consultationId);
  const leadDoc = await consultationDoc(leadId).get();
  if (!leadDoc.exists) return { createdCount: 0, skippedCount: 0 };
  const rawLead = fromFirestoreDoc<{
    name: string;
    phone: string;
    preferredTime: string;
    preferredTimeSlot?: string | null;
    preferredContactMethod?: string;
  }>(leadDoc);
  if (!rawLead) return { createdCount: 0, skippedCount: 0 };
  const lead = decryptLeadContact(rawLead, true);

  const templates = await ensureMessageTemplates();
  const now = new Date();
  let createdCount = 0;
  let skippedCount = 0;

  for (const template of templates) {
    if (!template.enabled) continue;
    const scheduledAt = getAutomationSchedule(template.templateKey, now);
    const ymd = ymdKst(now).replace(/-/g, "");
    const hhmm = hhmmKst(now);
    const jobId = `${leadId}_${template.templateKey}_${ymd}${hhmm}`;
    const jobRef = firestore.collection("messageJobs").doc(jobId);

    const jobData = toFirestoreDoc({
      consultationId: leadId,
      templateKey: template.templateKey,
      channel: template.channel,
      recipient: encryptLeadField(lead.phone),
      body: encryptLeadField(renderMessageTemplate(template.body, lead)),
      scheduledAt,
      status: "scheduled",
      attemptCount: 0,
      lastError: null,
      sentAt: null,
      createdAt: now,
    });

    const created = await firestore.runTransaction(async (tx) => {
      const jobSnap = await tx.get(jobRef);
      if (jobSnap?.exists) return false;
      tx.create(jobRef, jobData);
      return true;
    });
    if (created) createdCount++;
    else skippedCount++;
  }
  await firestore.collection("consultationEvents").add(
    toFirestoreDoc({
      consultationId: leadId,
      eventType: "automations_queued",
      detail: "감사·리마인드·부재중 후속 발송이 준비되었습니다.",
      createdAt: now,
    })
  );
  return { createdCount, skippedCount };
}

export async function listMessageQueue(limit = 250) {
  const snap = await firestore.collection("messageJobs").orderBy("scheduledAt", "asc").limit(limit).get();
  const jobs = snap.docs.map((doc) => fromFirestoreDoc<MessageJob>(doc));
  if (!jobs.length) return [];

  const consultationIds = Array.from(new Set(jobs.map((j) => j.consultationId).filter(Boolean)));
  const leadNameMap = new Map<string, string>();
  if (consultationIds.length > 0) {
    const refs = consultationIds.map((id) => consultationDoc(id));
    const leadDocs = await firestore.getAll(...refs);
    for (const doc of leadDocs) {
      if (doc.exists) {
        const data = doc.data();
        if (data && typeof data.name === "string") leadNameMap.set(doc.id, decryptLeadField(data.name, false));
      }
    }
  }

  return jobs.map((job) => ({
    id: job.id,
    consultationId: job.consultationId,
    ...presentMessageJob({ recipient: job.recipient, body: job.body }),
    templateKey: job.templateKey,
    channel: job.channel,
    scheduledAt: job.scheduledAt ?? null,
    status: job.status,
    attemptCount: job.attemptCount ?? 0,
    lastError: job.lastError ?? null,
    leadName: leadNameMap.get(job.consultationId) ?? null,
  }));
}

export async function updateMessageJobStatus(
  id: string | number,
  status: MessageJobStatus,
  error?: string
): Promise<void> {
  const jobId = String(id);
  const docRef = firestore.collection("messageJobs").doc(jobId);
  const docSnap = await docRef.get();
  if (!docSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "메시지 작업을 찾을 수 없습니다." });
  const updateData: Record<string, unknown> = {
    status,
    lastError: error ?? null,
    attemptCount: FieldValue.increment(1),
  };
  if (status === "sent") updateData.sentAt = Timestamp.fromDate(new Date());
  await docRef.update(updateData);
}
