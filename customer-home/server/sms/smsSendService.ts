import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { BUSINESS_INFO_DEFAULTS } from "../../shared/businessInfoDefaults.js";
import { assertLeadAccessById } from "../leadAccessHelpers.js";
import { getSystemConfig } from "../db/admin.systemConfig.js";
import { decryptLeadContact, encryptLeadField } from "../db/leadCrypto.js";
import { createAuditLog } from "../db/auditLogs.js";
import { SMS_TEMPLATES, renderTemplate } from "./smsTemplates.js";
import { checkAdAllowed, decorateAd, estimateCost } from "./smsPolicy.js";
import { sendSolapi, type SolapiSendDeps } from "./solapiClient.js";

export interface SendLeadSmsActor { id: string; name: string; role: string; openId?: string; branchId?: string | null; }
export interface SendLeadSmsInput { consultationId: string; templateKey: string; idempotencyKey: string; actor: SendLeadSmsActor; }
export interface SendLeadSmsDeps extends SolapiSendDeps { now?: () => Date; }
export interface SolapiSmsConfig { apiKey?: string; apiSecret?: string; senderPhone?: string; optOutNumber?: string; }

export async function getNextAppointmentDate(consultationId: string, now: Date): Promise<string | null> {
  try {
    const snap = await firestore.collection("appointments").where("consultationId", "==", String(consultationId)).get();
    if (snap.empty) return null;
    const futureDates: Date[] = [];
    for (const doc of snap.docs) {
      const data = doc.data() || {};
      if (!data.startAt) continue;
      const d = typeof data.startAt?.toDate === "function" ? data.startAt.toDate() : new Date(data.startAt);
      if (!isNaN(d.getTime()) && d.getTime() > now.getTime()) futureDates.push(d);
    }
    if (futureDates.length === 0) return null;
    futureDates.sort((a, b) => a.getTime() - b.getTime());
    const earliest = futureDates[0];
    const month = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", month: "numeric" }).format(earliest);
    const day = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", day: "numeric" }).format(earliest);
    const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(earliest);
    return `${month}월 ${day}일 ${time}`;
  } catch {
    return null;
  }
}

export async function sendLeadSms(input: SendLeadSmsInput, deps: SendLeadSmsDeps = {}) {
  const getNow = deps.now || (() => new Date());
  const now = getNow();

  const template = SMS_TEMPLATES.find((t) => t.key === input.templateKey);
  if (!template) throw new TRPCError({ code: "BAD_REQUEST", message: "존재하지 않는 템플릿입니다." });

  const lead = await assertLeadAccessById(input.consultationId, input.actor);
  const jobId = `manual_${input.idempotencyKey}`;
  const jobRef = firestore.collection("messageJobs").doc(jobId);
  const existingSnap = await jobRef.get();

  if (existingSnap.exists) {
    const existingData = existingSnap.data() || {};
    if (String(existingData.consultationId) !== String(input.consultationId)) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "잘못된 요청입니다. (동일 idempotencyKey에 다른 상담 ID)" });
    }
    let status = existingData.status;
    let lastError = existingData.lastError || null;
    const createdAt = existingData.createdAt?.toDate ? existingData.createdAt.toDate() : new Date(existingData.createdAt || now);
    if (status === "sending" && now.getTime() - createdAt.getTime() > 2 * 60 * 1000) {
      status = await firestore.runTransaction(async (tx) => {
        const snap = await tx.get(jobRef);
        if (!snap.exists) return "unknown";
        const d = snap.data() || {};
        if (d.status === "sending") {
          lastError = "발송 결과 확인 불가(2분 경과)";
          tx.update(jobRef, { status: "unknown", lastError });
          return "unknown";
        }
        return d.status;
      });
    }
    const decrypted = decryptLeadContact(lead, true);
    const cleanPhone = (decrypted.phone || "").replace(/\D/g, "");
    const last4 = cleanPhone.slice(-4);
    let formattedSentAt: string | null = null;
    if (existingData.sentAt) {
      const sDate = typeof existingData.sentAt.toDate === "function" ? existingData.sentAt.toDate() : new Date(existingData.sentAt);
      if (!isNaN(sDate.getTime())) formattedSentAt = sDate.toISOString();
    }
    return { status, jobId, last4, kind: template.kind, cost: estimateCost(existingData.renderedBody || template.body), sentAt: formattedSentAt, lastError };
  }

  const decryptedLead = decryptLeadContact(lead, true);
  const rawName = decryptedLead.name || "";
  const rawPhone = decryptedLead.phone || "";
  const cleanPhone = rawPhone.replace(/\D/g, "");

  if (rawName.includes("[복호화 오류]") || rawPhone.includes("[복호화 오류]") || !/^01\d{8,9}$/.test(cleanPhone)) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "손님 연락처를 확인할 수 없습니다" });
  }

  if (template.kind === "ad") {
    const adCheck = checkAdAllowed(decryptedLead, now);
    if (!adCheck.ok) {
      const reasonMsgMap: Record<string, string> = {
        no_consent: "마케팅 동의가 없는 고객입니다.", opted_out: "마케팅 수신을 거부한 고객입니다.",
        consent_expired: "마케팅 동의가 2년 경과하여 만료되었습니다.", night: "야간 시간대(21:00~08:00)에는 광고 문자를 발송할 수 없습니다.",
      };
      throw new TRPCError({ code: "FORBIDDEN", message: reasonMsgMap[adCheck.reason] || "광고 문자 발송이 제한되었습니다." });
    }
  }

  const sysConfig = await getSystemConfig("solapi_sms");
  const config = (sysConfig?.valueJson || {}) as SolapiSmsConfig;
  if (!config.apiKey || !config.apiSecret || !config.senderPhone || (template.kind === "ad" && !config.optOutNumber)) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "문자 발송 설정이 완료되지 않았습니다." });
  }

  const bizConfig = await getSystemConfig("business_info");
  const bizValue = (bizConfig?.valueJson || {}) as { companyName?: string };
  const companyName = bizValue.companyName || BUSINESS_INFO_DEFAULTS.companyName;
  const apptDateStr = await getNextAppointmentDate(input.consultationId, now);

  let body = renderTemplate(template, {
    name: decryptedLead.name || "고객", date: apptDateStr, agent: input.actor.name, company: companyName, phone: config.senderPhone,
  });
  if (template.kind === "ad") {
    body = decorateAd(body, { company: companyName, optOutNumber: config.optOutNumber! });
  }

  const cost = estimateCost(body);
  const last4 = cleanPhone.slice(-4);

  const jobData = {
    consultationId: String(input.consultationId), source: "manual", templateKey: template.key, templateVersion: template.version,
    kind: template.kind, channel: "sms", recipient: encryptLeadField(cleanPhone), body: encryptLeadField(body), renderedBody: body,
    consentSnapshot: { marketingConsentAt: decryptedLead.marketingConsentAt || null, marketingOptOutAt: (decryptedLead as any).marketingOptOutAt || null },
    actorId: input.actor.id, actorName: input.actor.name, branchId: lead.branchId || null, createdAt: Timestamp.fromDate(now),
    status: "sending", attemptCount: 1, lastError: null, sentAt: null,
  };

  const created = await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(jobRef);
    if (snap.exists) return false;
    tx.create(jobRef, jobData);
    return true;
  });

  if (!created) {
    const snap = await jobRef.get();
    const data = snap.data() || {};
    if (String(data.consultationId) !== String(input.consultationId)) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "잘못된 요청입니다. (동일 idempotencyKey에 다른 상담 ID)" });
    }
    let formattedSentAt: string | null = null;
    if (data.sentAt) {
      const sDate = typeof data.sentAt.toDate === "function" ? data.sentAt.toDate() : new Date(data.sentAt);
      if (!isNaN(sDate.getTime())) formattedSentAt = sDate.toISOString();
    }
    return { status: data.status, jobId, last4, kind: template.kind, cost, sentAt: formattedSentAt, lastError: data.lastError || null };
  }

  const sendResult = await sendSolapi({ apiKey: config.apiKey, apiSecret: config.apiSecret, from: config.senderPhone, to: cleanPhone, text: body }, deps);

  let finalStatus: string;
  let finalLastError: string | null = null;
  let sentAtDate: Date | null = null;

  if (sendResult.ok) {
    finalStatus = "sent";
    sentAtDate = now;
    await jobRef.update({ status: "sent", sentAt: Timestamp.fromDate(now), providerMessageId: sendResult.messageId || null });
  } else {
    finalStatus = "failed";
    finalLastError = sendResult.error || "발송 실패";
    await jobRef.update({ status: "failed", lastError: finalLastError });
  }

  await createAuditLog({
    actorId: input.actor.id, action: "sms.send", entityType: "consultation", entityId: String(input.consultationId),
    afterJson: JSON.stringify({ templateKey: template.key, kind: template.kind, status: finalStatus, last4 }),
  });

  return { status: finalStatus, jobId, last4, kind: template.kind, cost, sentAt: sentAtDate ? sentAtDate.toISOString() : null, lastError: finalLastError };
}
