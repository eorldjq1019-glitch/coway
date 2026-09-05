import crypto from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { ENV } from "../_core/env.js";

export function hashIp(ip: string): string {
  const secret = (ENV.ipHashSecret || ENV.cookieSecret || "coway_default_ip_hash_salt_secret_32b").trim();
  return crypto.createHmac("sha256", secret).update(ip).digest("hex");
}

export async function recordAgentIntakeReceived(params: {
  consultationId: string;
  agent: { name: string; version?: string; contact?: string };
  ip: string;
  submittedFields: string[];
  idempotencyKey: string;
}): Promise<string> {
  const now = new Date();
  const docRef = await firestore.collection("auditLogs").add({
    action: "agent_intake_received",
    consultationId: params.consultationId,
    agent: params.agent,
    ipHash: hashIp(params.ip),
    submittedFields: params.submittedFields,
    idempotencyKey: params.idempotencyKey,
    createdAt: Timestamp.fromDate(now),
    timestamp: now.toISOString(),
  });
  return docRef.id;
}

export async function recordAgentIntakeConfirmed(params: {
  consultationId: string;
  confirmedAt?: Date;
}): Promise<string> {
  const now = params.confirmedAt || new Date();
  const docRef = await firestore.collection("auditLogs").add({
    action: "agent_intake_confirmed",
    consultationId: params.consultationId,
    confirmedAt: Timestamp.fromDate(now),
    timestamp: now.toISOString(),
  });
  return docRef.id;
}

export async function getAgentConsultationByToken(token: string): Promise<any> {
  if (!token) return null;
  const snap = await firestore.collection("consultationRequests").where("confirmationToken", "==", token).limit(1).get();
  if (!snap.empty) {
    const doc = snap.docs[0];
    return { id: doc.id, ...doc.data() };
  }
  const byId = await firestore.collection("consultationRequests").doc(token).get();
  if (byId.exists) {
    return { id: byId.id, ...byId.data() };
  }
  return null;
}

export async function confirmAgentConsultation(token: string): Promise<{ id: string; status: string; alreadyConfirmed: boolean }> {
  const record = await getAgentConsultationByToken(token);
  if (!record) {
    throw new Error("유효하지 않은 확인 링크이거나 만료되었습니다.");
  }
  if (record.status === "confirmed") {
    return { id: record.id, status: "confirmed", alreadyConfirmed: true };
  }
  if (record.status === "expired") {
    throw new Error("72시간이 경과하여 만료된 신청 건입니다. 다시 신청해 주세요.");
  }
  const now = new Date();
  await firestore.collection("consultationRequests").doc(record.id).update({
    status: "confirmed",
    leadStage: "confirmed",
    consentConfirmedAt: Timestamp.fromDate(now),
    updatedAt: Timestamp.fromDate(now),
  });
  await recordAgentIntakeConfirmed({ consultationId: record.id, confirmedAt: now });
  return { id: record.id, status: "confirmed", alreadyConfirmed: false };
}

export async function expireUnconfirmedAgentIntakes(): Promise<{ expiredCount: number }> {
  const cutoff = new Date(Date.now() - 72 * 60 * 60 * 1000);
  const snap = await firestore
    .collection("consultationRequests")
    .where("status", "==", "agent_pending_confirmation")
    .limit(100)
    .get();

  if (!snap || snap.empty) return { expiredCount: 0 };
  const batch = firestore.batch();
  const now = new Date();
  let count = 0;
  for (const doc of snap.docs) {
    const data = doc.data();
    if (data.source !== "agent") continue;
    const createdAt = data.createdAt?.toDate ? data.createdAt.toDate() : (data.createdAt ? new Date(data.createdAt) : null);
    if (!createdAt || createdAt > cutoff) continue;
    batch.update(doc.ref, {
      status: "expired",
      leadStage: "expired",
      phone: "010-****-****",
      expiredAt: Timestamp.fromDate(now),
      expiredReason: "72시간 고객 미확인에 따른 자동 파기 및 비식별화",
    });
    count++;
  }
  if (count > 0) {
    await batch.commit();
  }
  return { expiredCount: count };
}
