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
import { withIndexFallback } from "./indexFallback.js";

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
    if (!snap.docs[0]) {
      try {
        await collectionRef.doc(template.templateKey).create(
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
      } catch (err: any) {
        if (!(err?.code === 6 || err?.code === "ALREADY_EXISTS" || String(err?.message || "").includes("ALREADY_EXISTS") || String(err?.message || "").includes("already exists"))) {
          throw err;
        }
      }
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
    try {
      await collectionRef.doc(input.templateKey).create(toFirestoreDoc({
        templateKey: input.templateKey, name: input.name, channel: input.channel, body: input.body, enabled: input.enabled, createdAt: now, updatedAt: now,
      }));
    } catch (err: any) {
      if (err?.code === 6 || err?.code === "ALREADY_EXISTS" || String(err?.message || "").includes("ALREADY_EXISTS") || String(err?.message || "").includes("already exists")) {
        await collectionRef.doc(input.templateKey).update({ name: input.name, channel: input.channel, body: input.body, enabled: input.enabled, updatedAt: Timestamp.fromDate(now) });
      } else {
        throw err;
      }
    }
  }
}

export async function queueLeadAutomations(consultationId: string | number): Promise<{ createdCount: number; skippedCount: number }> {
  // 10-11 사장님 결정: 자동 3종 생성 중단 — 문자는 상담원이 smsSend 로 직접
  return { createdCount: 0, skippedCount: 0 };
}

function queryActiveMessageJobs(limit: number) {
  return firestore
    .collection("messageJobs")
    .where("status", "in", ["draft", "scheduled", "ready", "sending", "failed"])
    .orderBy("scheduledAt", "asc")
    .limit(limit)
    .get();
}

function queryFinishedMessageJobs() {
  return firestore
    .collection("messageJobs")
    .where("status", "in", ["sent", "cancelled"])
    .orderBy("scheduledAt", "desc")
    .limit(20)
    .get();
}

function queryLegacyMessageJobs(limit: number) {
  return firestore
    .collection("messageJobs")
    .orderBy("scheduledAt", "asc")
    .limit(limit)
    .get();
}

export async function listMessageQueue(limit = 250) {
  const docs = await withIndexFallback(
    async () => {
      const [activeSnap, finishedSnap] = await Promise.all([
        queryActiveMessageJobs(limit),
        queryFinishedMessageJobs(),
      ]);
      return [...activeSnap.docs, ...finishedSnap.docs];
    },
    async () => {
      const snap = await queryLegacyMessageJobs(limit);
      return snap.docs;
    },
    "partnerMessaging.queue"
  );
  const seenIds = new Set<string>();
  const jobs: MessageJob[] = [];
  for (const doc of docs || []) {
    if (!seenIds.has(doc.id)) {
      seenIds.add(doc.id);
      jobs.push(fromFirestoreDoc<MessageJob>(doc));
    }
  }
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
    status: (["sending", "unknown"].includes(job.status) ? "failed" : job.status) as any,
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
  const cur = docSnap.data()?.status;
  if ((cur === "sent" || cur === "cancelled") && status !== cur || cur === "sending" && status === "ready") throw new TRPCError({ code: "CONFLICT", message: "이미 발송했거나 취소된 작업은 상태를 바꿀 수 없습니다." });
  const updateData: Record<string, unknown> = {
    status,
    lastError: error ?? null,
    attemptCount: FieldValue.increment(1),
  };
  if (status === "sent") updateData.sentAt = Timestamp.fromDate(new Date());
  await docRef.update(updateData);
}
