import crypto from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { ENV } from "../_core/env.js";
import { hashLeadToken } from "../../shared/tokenHash.js";
import { decryptLeadField, computePhoneHash } from "./leadCrypto.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";
import { runPostCreateEffects, getConsentLegalMeta, getTermsLegalMeta, handleFailure } from "./consultationPostCreate.js";
import { captureServerError } from "../_core/monitoring.js";

export function hashIp(ip: string): string {
  return crypto.createHmac("sha256", (ENV.ipHashSecret || ENV.cookieSecret || "coway_default_ip_hash_salt_secret_32b").trim()).update(ip).digest("hex");
}

export async function recordAgentIntakeReceived(params: {
  consultationId: string; agent: { name: string; version?: string; contact?: string }; ip: string; submittedFields: string[]; idempotencyKey: string;
}): Promise<string> {
  const now = new Date();
  return (await firestore.collection("auditLogs").add({ action: "agent_intake_received", consultationId: params.consultationId, agent: params.agent, ipHash: hashIp(params.ip), submittedFields: params.submittedFields, idempotencyKey: params.idempotencyKey, createdAt: Timestamp.fromDate(now), timestamp: now.toISOString() })).id;
}

export async function recordAgentIntakeConfirmed(params: {
  consultationId: string; confirmedAt?: Date; privacyAgreed?: boolean; termsAgreed?: boolean;
  consentVersion?: string | null; consentTextHash?: string | null; termsVersion?: string | null; termsTextHash?: string | null;
}): Promise<string> {
  const now = params.confirmedAt || new Date();
  const privacyAgreed = params.privacyAgreed ?? true, termsAgreed = params.termsAgreed ?? true;
  const consentVersion = params.consentVersion ?? null, consentTextHash = params.consentTextHash ?? null, termsVersion = params.termsVersion ?? null, termsTextHash = params.termsTextHash ?? null;
  const afterJson = { consentVersion, consentTextHash, termsVersion, termsTextHash, privacyAgreed, termsAgreed };
  return (await firestore.collection("auditLogs").add({ action: "agent_intake_confirmed", consultationId: params.consultationId, confirmedAt: Timestamp.fromDate(now), timestamp: now.toISOString(), privacyAgreed, termsAgreed, consentVersion, consentTextHash, termsVersion, termsTextHash, afterJson })).id;
}

export async function isTokenFailBlocked(ip: string): Promise<boolean> {
  try {
    const keyHash = crypto.createHash("sha256").update(`agentconfirm:fail:ip:${ip}`).digest("hex").slice(0, 32);
    const snap = await firestore.collection("rate_guard").doc(`limit_${keyHash}`).get();
    if (snap?.exists) {
      const raw = Array.isArray(snap.data()?.timestamps) ? snap.data()!.timestamps : [], now = Date.now();
      return raw.filter((t: number) => now - t < 3600_000).length >= 5;
    }
  } catch { return false; }
  return false;
}

export async function getAgentConsultationByToken(token: string): Promise<any> {
  if (!token) return null;
  const snap = await firestore.collection("consultationRequests").where("confirmationTokenHash", "==", hashLeadToken(token)).limit(1).get();
  return snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() };
}

const statusErr = (msg: string, code: string, statusCode: number) => Object.assign(new Error(msg), { code, statusCode });

export async function confirmAgentConsultation(token: string, options?: any): Promise<{
  id: string; status: string; alreadyConfirmed: boolean; transitioned?: boolean;
}> {
  if (!options || options.privacyAgreed !== true || options.termsAgreed !== true) {
    throw statusErr("개인정보 수집·이용 및 이용약관 동의가 필요합니다.", "CONSENT_REQUIRED", 400);
  }
  const initial = await getAgentConsultationByToken(token);
  if (!initial) throw statusErr("유효하지 않은 확인 링크이거나 만료되었습니다.", "NOT_FOUND", 404);
  const docId = initial.id, docRef = firestore.collection("consultationRequests").doc(docId), markerRef = firestore.collection("agentConfirmEffects").doc(docId);
  const tokenHash = hashLeadToken(token), callId = crypto.randomUUID();
  const { consentVersion, consentTextHash } = options?.consentMeta || await getConsentLegalMeta();
  const { termsVersion, termsTextHash } = options?.termsMeta || await getTermsLegalMeta();

  if (!consentVersion || !consentTextHash || !termsVersion || !termsTextHash) {
    captureServerError(new Error("LEGAL_META_UNAVAILABLE: 법률 문서 메타데이터를 조회할 수 없습니다."), { stage: "agentIntake.confirmAgentConsultation.legalMeta", tokenHash });
    throw statusErr("법률 문서 메타데이터를 조회할 수 없습니다.", "LEGAL_META_UNAVAILABLE", 503);
  }

  let result: any;
  try {
    result = await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      if (!snap?.exists) throw statusErr("유효하지 않은 확인 링크이거나 만료되었습니다.", "NOT_FOUND", 404);
      const record = snap.data() || {};
      if (record.source !== "agent") throw statusErr(`확인할 수 없는 상담 상태이거나 대상이 아닙니다: ${record.status}`, "INVALID_STATUS", 409);

      const markerSnap = await tx.get(markerRef), markerData = markerSnap?.exists ? markerSnap.data() : null;
      if (record.status !== "agent_pending_confirmation") {
        if (markerData?.callId === callId) {
          const isMerged = !!markerData.merged, rawName = record.name ? decryptLeadField(record.name, false) : undefined;
          return { id: docId, status: "confirmed", alreadyConfirmed: false, transitioned: true, merged: isMerged, effectsInput: !isMerged ? { name: rawName, branchId: record.branchId ?? null } : null, expired: false };
        }
        if (record.status === "confirmed" || record.status === "new") {
          return { id: docId, status: "confirmed", alreadyConfirmed: true, transitioned: false, merged: false, effectsInput: null, expired: false };
        }
        throw statusErr(`확인할 수 없는 상담 상태이거나 대상이 아닙니다: ${record.status}`, "INVALID_STATUS", 409);
      }

      const now = new Date();
      const createdAt = record.createdAt?.toDate ? record.createdAt.toDate() : (record.createdAt ? new Date(record.createdAt) : now);
      if (now.getTime() - createdAt.getTime() > 72 * 3600_000 || record.status === "expired") {
        return { id: docId, status: "expired", alreadyConfirmed: false, transitioned: false, merged: false, effectsInput: null, expired: true };
      }

      const phoneHash = record.phoneHash || (record.phone ? computePhoneHash(normalizePhoneKr(decryptLeadField(record.phone, false)) || "") : null);
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
      let matchedHumanId: string | null = null;
      if (phoneHash) {
        const dupSnap = await tx.get(firestore.collection("consultationRequests").where("phoneHash", "==", phoneHash).limit(20));
        for (const d of dupSnap?.docs || []) {
          if (d.id === docId || d.data()?.source === "agent") continue;
          const cTime = d.data()?.createdAt?.toDate ? d.data().createdAt.toDate() : (d.data()?.createdAt ? new Date(d.data().createdAt) : null);
          if (cTime && cTime >= thirtyDaysAgo) { matchedHumanId = d.id; break; }
        }
      }

      const isMerged = !!matchedHumanId;
      let markerCreated = false;
      if (!markerSnap?.exists) {
        try { tx.create(markerRef, { callId, tokenHash, merged: isMerged, createdAt: Timestamp.fromDate(now) }); markerCreated = true; }
        catch (e: any) { if (e?.code === 6 || /already exists/i.test(e?.message)) markerCreated = false; else throw e; }
      }

      tx.update(docRef, {
        status: "new", leadStage: "new", consent: true, consentState: "customer_confirmed", consentAgreedAt: now, consentAt: now,
        consentVersion, consentTextHash, consentConfirmedAt: Timestamp.fromDate(now), termsVersion, termsTextHash, termsAgreedAt: now,
        confirmationToken: null, confirmationTokenHash: null, agentConfirmExpiresAt: FieldValue.delete(), updatedAt: Timestamp.fromDate(now),
        ...(matchedHumanId ? { duplicateOf: matchedHumanId } : {}),
      });

      const rawName = record.name ? decryptLeadField(record.name, false) : undefined;
      const effectsInput = (!isMerged && markerCreated) ? { name: rawName, branchId: record.branchId ?? null } : null;
      return { id: docId, status: "confirmed", alreadyConfirmed: false, transitioned: true, merged: isMerged, effectsInput, expired: false };
    });
  } catch (err: any) {
    if (err?.code === "NOT_FOUND" || err?.code === "INVALID_STATUS" || err?.statusCode === 404 || err?.statusCode === 409 || err?.statusCode === 410 || err?.statusCode === 503) throw err;
    const markerSnap = await markerRef.get().catch(() => null), markerData = markerSnap?.exists ? markerSnap.data() : null;
    if (markerData?.callId === callId) {
      const docSnap = await docRef.get().catch(() => null), record = docSnap?.exists ? (docSnap.data() || {}) : {};
      const isMerged = !!markerData.merged, rawName = record.name ? decryptLeadField(record.name, false) : undefined;
      result = { id: docId, status: "confirmed", alreadyConfirmed: false, transitioned: true, merged: isMerged, effectsInput: !isMerged ? { name: rawName, branchId: record.branchId ?? null } : null, expired: false };
    } else throw err;
  }

  if (result.expired) {
    const expNow = new Date();
    await firestore.runTransaction(async (expTx) => {
      const s = await expTx.get(docRef);
      if (s?.exists && (s.data() || {}).status === "agent_pending_confirmation") {
        expTx.update(docRef, { status: "expired", leadStage: "expired", phone: "010-****-****", confirmationToken: null, confirmationTokenHash: null, agentConfirmExpiresAt: FieldValue.delete(), expiredAt: Timestamp.fromDate(expNow), expiredReason: "72시간 고객 미확인에 따른 자동 파기", updatedAt: Timestamp.fromDate(expNow) });
      }
    }).catch((e) => handleFailure("agentIntake.expireOnConfirm", docId, e));
    throw statusErr("72시간이 경과하여 만료된 신청 건입니다. 다시 신청해 주세요.", "EXPIRED", 410);
  }

  if (result.transitioned) {
    await recordAgentIntakeConfirmed({
      consultationId: docId, consentVersion, consentTextHash, termsVersion, termsTextHash, privacyAgreed: options.privacyAgreed, termsAgreed: options.termsAgreed,
    }).catch((e) => handleFailure("agentIntake.recordConfirmed", docId, e));
  }
  if (result.effectsInput) {
    try { await runPostCreateEffects(docId, result.effectsInput); } catch (e) { await handleFailure("agentIntake.postCreateEffects", docId, e); }
  }
  return { id: result.id, status: result.status, alreadyConfirmed: result.alreadyConfirmed, transitioned: result.transitioned };
}

export async function expireUnconfirmedAgentIntakes(): Promise<{ expiredCount: number }> {
  const now = new Date(), cutoff = new Date(now.getTime() - 72 * 3600_000);
  let totalExpired = 0;
  for (let i = 0; i < 10; i++) {
    const snap = await firestore.collection("consultationRequests").where("agentConfirmExpiresAt", "<=", now).limit(100).get();
    if (!snap || snap.empty) break;
    const batch = firestore.batch();
    for (const doc of snap.docs) {
      if (doc.data().status === "agent_pending_confirmation") {
        batch.update(doc.ref, { status: "expired", leadStage: "expired", phone: "010-****-****", expiredAt: Timestamp.fromDate(now), expiredReason: "72시간 고객 미확인에 따른 자동 파기 및 비식별화", confirmationToken: null, confirmationTokenHash: null, agentConfirmExpiresAt: FieldValue.delete() });
        totalExpired++;
      } else { batch.update(doc.ref, { agentConfirmExpiresAt: FieldValue.delete() }); }
    }
    await batch.commit();
    if (snap.docs.length < 100) break;
  }
  let lastLegacyDoc: any = null;
  for (let i = 0; i < 10; i++) {
    let q: any = firestore.collection("consultationRequests").where("status", "==", "agent_pending_confirmation");
    if (lastLegacyDoc && typeof q.startAfter === "function") q = q.startAfter(lastLegacyDoc);
    const snap = await q.limit(100).get();
    if (!snap || snap.empty) break;
    const batch = firestore.batch();
    let batchCount = 0;
    for (const doc of snap.docs) {
      const data = doc.data();
      if (data.agentConfirmExpiresAt !== undefined && data.agentConfirmExpiresAt !== null) continue;
      if (data.source !== "agent") continue;
      const createdAt = data.createdAt?.toDate ? data.createdAt.toDate() : (data.createdAt ? new Date(data.createdAt) : null);
      if (!createdAt || createdAt > cutoff) continue;
      batch.update(doc.ref, { status: "expired", leadStage: "expired", phone: "010-****-****", expiredAt: Timestamp.fromDate(now), expiredReason: "72시간 고객 미확인에 따른 자동 파기 및 비식별화", confirmationToken: null, confirmationTokenHash: null, agentConfirmExpiresAt: FieldValue.delete() });
      totalExpired++; batchCount++;
    }
    if (batchCount > 0) await batch.commit();
    lastLegacyDoc = snap.docs[snap.docs.length - 1];
    if (snap.docs.length < 100) break;
  }
  return { expiredCount: totalExpired };
}
