import crypto from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { ENV } from "../_core/env.js";
import { hashLeadToken } from "../../shared/tokenHash.js";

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
}export async function isTokenFailBlocked(ip: string): Promise<boolean> {
  try {
    const key = `agentconfirm:fail:ip:${ip}`;
    const keyHash = crypto.createHash("sha256").update(key).digest("hex").slice(0, 32);
    const snap = await firestore.collection("rate_guard").doc(`limit_${keyHash}`).get();
    if (snap && snap.exists) {
      const data = snap.data();
      const raw = Array.isArray(data?.timestamps) ? data.timestamps : [];
      const now = Date.now();
      return raw.filter((t: number) => now - t < 3600_000).length >= 5;
    }
  } catch (err) {
    return false;
  }
  return false;
}

export async function getAgentConsultationByToken(token: string): Promise<any> {
  if (!token) return null;
  const hash = hashLeadToken(token);
  const snap = await firestore.collection("consultationRequests").where("confirmationTokenHash", "==", hash).limit(1).get();
  if (!snap.empty) {
    const doc = snap.docs[0];
    return { id: doc.id, ...doc.data() };
  }
  return null;
}

export async function confirmAgentConsultation(token: string): Promise<{ id: string; status: string; alreadyConfirmed: boolean }> {
  const record = await getAgentConsultationByToken(token);
  if (!record) {
    const err: any = new Error("유효하지 않은 확인 링크이거나 만료되었습니다.");
    err.statusCode = 404;
    err.code = "NOT_FOUND";
    throw err;
  }

  if (record.source !== "agent" || record.status !== "agent_pending_confirmation") {
    if (record.source === "agent" && record.status === "confirmed") {
      return { id: record.id, status: "confirmed", alreadyConfirmed: true };
    }
    const err: any = new Error(`확인할 수 없는 상담 상태이거나 대상이 아닙니다: ${record.status}`);
    err.statusCode = 409;
    err.code = "INVALID_STATUS";
    throw err;
  }

  const now = new Date();
  const createdAt = record.createdAt?.toDate
    ? record.createdAt.toDate()
    : record.createdAt
    ? new Date(record.createdAt)
    : now;

  if (now.getTime() - createdAt.getTime() > 72 * 3600_000 || record.status === "expired") {
    await firestore.collection("consultationRequests").doc(record.id).update({
      status: "expired",
      leadStage: "expired",
      phone: "010-****-****",
      confirmationToken: null,
      confirmationTokenHash: null,
      expiredAt: Timestamp.fromDate(now),
      expiredReason: "72시간 고객 미확인에 따른 자동 파기",
      updatedAt: Timestamp.fromDate(now),
    });
    const err: any = new Error("72시간이 경과하여 만료된 신청 건입니다. 다시 신청해 주세요.");
    err.statusCode = 410;
    err.code = "EXPIRED";
    throw err;
  }

  await firestore.collection("consultationRequests").doc(record.id).update({
    status: "confirmed",
    leadStage: "confirmed",
    consentConfirmedAt: Timestamp.fromDate(now),
    confirmationToken: null,
    confirmationTokenHash: null,
    updatedAt: Timestamp.fromDate(now),
  });
  await recordAgentIntakeConfirmed({ consultationId: record.id, confirmedAt: now });
  return { id: record.id, status: "confirmed", alreadyConfirmed: false };
}

export async function expireUnconfirmedAgentIntakes(): Promise<{ expiredCount: number }> {
  const cutoff = new Date(Date.now() - 72 * 60 * 60 * 1000);
  let totalExpired = 0;
  for (let i = 0; i < 10; i++) {
    const snap = await firestore
      .collection("consultationRequests")
      .where("status", "==", "agent_pending_confirmation")
      .limit(100)
      .get();

    if (!snap || snap.empty) break;
    const batch = firestore.batch();
    const now = new Date();
    let batchCount = 0;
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
        confirmationToken: null,
        confirmationTokenHash: null,
      });
      batchCount++;
    }
    if (batchCount > 0) {
      await batch.commit();
      totalExpired += batchCount;
    }
    if (snap.docs.length < 100 || batchCount === 0) break;
  }
  return { expiredCount: totalExpired };
}
