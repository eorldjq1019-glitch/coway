import crypto from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { createAuditLog, listUsers } from "../db.js";
import { createNotification } from "./notifications.js";
import { ymdKst, startOfDayKst } from "../../shared/kst.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";
import { canLeadStageTransition } from "../../shared/consultationTransitions.js";
import { checkPhoneRateGuard } from "./rateGuard.js";
import { toFirestoreDoc } from "./admin.shared.js";
import { stripUndefined } from "../../shared/stripUndefined.js";

export interface AutoAssignConfig { enabled: boolean; mode: "roundRobin" | "leastAssigned"; onlyOnDuty: boolean; }

export async function getAutoAssignConfig(): Promise<AutoAssignConfig> {
  try {
    const snap = await firestore.collection("systemConfigs").doc("autoAssign").get();
    if (snap?.exists) { const d = snap.data(); return { enabled: d?.enabled ?? true, mode: d?.mode ?? "roundRobin", onlyOnDuty: d?.onlyOnDuty ?? true }; }
  } catch (e) { captureServerError(e, { stage: "autoAssign.getConfig" }); }
  return { enabled: true, mode: "roundRobin", onlyOnDuty: true };
}

async function findLegacyLeadIdOutsideTx(phoneNorm: string, thirtyDaysAgo: Date): Promise<string | null> {
  try {
    const snap = await firestore.collection("consultationRequests").where("createdAt", ">=", thirtyDaysAgo).orderBy("createdAt", "desc").limit(500).get();
    for (const d of snap?.docs || []) if (d.data()?.phone && normalizePhoneKr(d.data()?.phone) === phoneNorm) return d.id;
  } catch (e) { captureServerError(e, { stage: "autoAssign.legacyScan" }); }
  return null;
}

async function findDuplicateInTx(tx: any, phoneNorm: string, now: Date, guardRef: any, legacyDocId?: string | null) {
  const snap = await tx.get(guardRef), exId = snap?.exists ? (snap.data()?.consultationId || snap.data()?.docId) : null;
  if (exId) {
    const cRef = firestore.collection("consultationRequests").doc(exId), cSnap = await tx.get(cRef);
    if (cSnap?.exists) {
      tx.update(cRef, { reopenedAt: now, reopenCount: FieldValue.increment(1), reapplyCount: FieldValue.increment(1), duplicateOf: exId });
      return { isDuplicate: true, docId: exId };
    }
  }
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
  const normSnap = await tx.get(firestore.collection("consultationRequests").where("phoneNorm", "==", phoneNorm).where("createdAt", ">=", thirtyDaysAgo).limit(1));
  let doc: any = (normSnap?.docs && !normSnap.empty) ? normSnap.docs[0] : null;
  if (!doc && legacyDocId) {
    const legSnap = await tx.get(firestore.collection("consultationRequests").doc(legacyDocId));
    if (legSnap?.exists) doc = legSnap;
  }
  if (doc) {
    tx.update(doc.ref, { reopenedAt: now, reopenCount: FieldValue.increment(1), reapplyCount: FieldValue.increment(1), duplicateOf: doc.id });
    tx.set(guardRef, { phoneNorm, dateKey: ymdKst(now), consultationId: doc.id, docId: doc.id, createdAt: now });
    return { isDuplicate: true, docId: doc.id };
  }
  return { isDuplicate: false };
}

export async function checkDuplicateLead(phone: string, now: Date, consultationId?: string): Promise<{ isDuplicate: boolean; docId?: string; reapplyCount?: number }> {
  try {
    const phoneNorm = normalizePhoneKr(phone);
    if (!phoneNorm) return { isDuplicate: false };
    const guardRef = firestore.collection("leadGuards").doc(`${phoneNorm}_${ymdKst(now)}`);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
    const legacyDocId = await findLegacyLeadIdOutsideTx(phoneNorm, thirtyDaysAgo);
    return await firestore.runTransaction(async (tx) => {
      const res = await findDuplicateInTx(tx, phoneNorm, now, guardRef, legacyDocId);
      if (res.isDuplicate) return res;
      if (consultationId) tx.set(guardRef, { phoneNorm, dateKey: ymdKst(now), consultationId, docId: consultationId, createdAt: now });
      return { isDuplicate: false };
    });
  } catch (e) { captureServerError(e, { stage: "autoAssign.checkDuplicate" }); }
  return { isDuplicate: false };
}

export async function recordLeadGuard(phone: string, consultationId: string, now: Date = new Date()): Promise<void> {
  const phoneNorm = normalizePhoneKr(phone);
  if (phoneNorm && consultationId) await firestore.collection("leadGuards").doc(`${phoneNorm}_${ymdKst(now)}`).set({ phoneNorm, dateKey: ymdKst(now), consultationId, docId: consultationId, createdAt: now }, { merge: true });
}

export async function createConsultationAtomic(input: any): Promise<{
  id: string; isDuplicate: boolean; portalToken?: string; portalExpiresAt?: Date; confirmationToken?: string;
}> {
  const now = input.now || new Date(), phone = input.phone, phoneNorm = normalizePhoneKr(phone);
  if (!phoneNorm) throw new TRPCError({ code: "BAD_REQUEST", message: "유효하지 않은 전화번호입니다." });
  const dateKey = ymdKst(now), guardRef = firestore.collection("leadGuards").doc(`${phoneNorm}_${dateKey}`);
  const consultationId = input.idempotencyKey || crypto.randomUUID(), consultRef = firestore.collection("consultationRequests").doc(consultationId);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000), legacyDocId = await findLegacyLeadIdOutsideTx(phoneNorm, thirtyDaysAgo);

  return await firestore.runTransaction(async (tx) => {
    const dup = await findDuplicateInTx(tx, phoneNorm, now, guardRef, legacyDocId);
    if (dup.isDuplicate && dup.docId) return { id: dup.docId, isDuplicate: true };

    const rateRes = await checkPhoneRateGuard(phone, now.getTime(), undefined, tx);
    if (!rateRes.allowed) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "너무 자주 신청하셨습니다. 10분 후 다시 시도해 주세요." });

    const portalToken = crypto.randomBytes(24).toString("base64url"), portalExpiresAt = new Date(now.getTime() + 30 * 86400000), confirmationToken = input.confirmationToken || crypto.randomBytes(16).toString("base64url");
    const completionToken = crypto.randomBytes(24).toString("base64url"), customerToken = crypto.randomBytes(24).toString("base64url"), slaDueAt = new Date(now.getTime() + 4 * 3600000);
    const preferredAt = input.preferredAt instanceof Date ? input.preferredAt : input.preferredAt ? new Date(input.preferredAt) : new Date(now.getTime() + 24 * 3600000);

    let finalChannel = input.preferredChannel || "phone";
    if (input.preferredContactMethod === "카카오톡") finalChannel = "kakao";
    else if (input.preferredContactMethod === "문자 메시지") finalChannel = "sms";
    const contactPreference = input.contactPreference || { mode: input.preferredContactMethod === "전화" || finalChannel === "phone" ? "call" : "no-call", channels: [finalChannel] };
    if (contactPreference.mode === "no-call") finalChannel = (contactPreference.channels?.find((c: any) => c !== "phone") || "sms") as any;

    const initialStatus = input.status === "agent_pending_confirmation" ? "agent_pending_confirmation" : (input.status === "remote-request" ? "remote-request" : "new");
    const docData: Record<string, any> = {
      name: input.name, phone: input.phone, phoneNorm, email: input.email ? input.email.trim().toLowerCase() : null,
      preferredAt, preferredTime: input.preferredTime ?? null, preferredTimeSlot: input.preferredTimeSlot ?? null,
      preferredContactMethod: input.preferredContactMethod ?? "전화", preferredDays: input.preferredDays ?? null,
      preferredChannel: finalChannel, contactPreference, portalToken, portalExpiresAt, confirmationToken, completionToken, customerToken,
      slaDueAt, status: initialStatus, leadStage: "new", priority: input.priority ?? "normal",
      source: input.source || (input.sourceToken ? "partner_application" : "home_tour"),
      partnerApprovalStatus: input.partnerApprovalStatus ?? (input.source === "partner_application" ? "pending" : null),
      referralCode: input.referralCode ?? null, issuedReferralCode: null,
      utmSource: input.utmSource ?? null, utmMedium: input.utmMedium ?? null, utmCampaign: input.utmCampaign ?? null,
      assignedToUserId: input.assignedToUserId ?? null, resultType: null, lastContactedAt: null, nextFollowUpAt: null, noResponseCount: 0,
      consentAgreedAt: now, consentAt: now, consentVersion: input.consentVersion ?? null, consentTextHash: input.consentTextHash ?? null,
      marketingConsentAt: input.marketingConsent ? now : null, nightConsentAt: input.nightConsent ? now : null,
      planJson: input.planJson || { productIds: [], monthlyTotal: 0 }, sourceToken: input.sourceToken ?? null, agent: input.agent ?? null,
      origin: input.origin || (input.source === "agent" ? "agent" : "home_tour"), contractReadiness: "consultation", timezone: input.timezone || "Asia/Seoul",
      reapplyCount: 1, idempotencyKey: consultationId, createdAt: now, updatedAt: now, branchId: input.branchId ?? null,
    };
    if (input.quoteSnapshot != null) docData.quoteSnapshot = input.quoteSnapshot;
    if (input.specialCode != null && input.specialCode.trim().length > 0) docData.specialCode = input.specialCode.trim();

    tx.create(guardRef, { consultationId, phoneNorm, dateKey, createdAt: now });
    tx.create(consultRef, toFirestoreDoc(stripUndefined(docData)));
    return { id: consultationId, isDuplicate: false, portalToken, portalExpiresAt, confirmationToken };
  });
}

export async function autoAssignLead(params: {
  consultationId: string; customerName: string; branchId?: string | null; currentStatus?: string;
}): Promise<{ assigned: boolean; assigneeId: string | null; reason?: string }> {
  const config = await getAutoAssignConfig();
  if (!config.enabled) return { assigned: false, assigneeId: null, reason: "auto_assign_disabled" };

  const allUsers = await listUsers();
  let candidateAgents = (Array.isArray(allUsers) ? allUsers : []).filter((u) => u.role === "agent" && ((u as any).status ?? "active") === "active");
  if (params.branchId) {
    const branchMatched = candidateAgents.filter((u) => u.branchId === params.branchId);
    if (branchMatched.length > 0) candidateAgents = branchMatched;
  }

  if (config.onlyOnDuty) {
    const todayStr = ymdKst(new Date());
    try {
      const attSnap = await firestore.collection("agentAttendances").where("date", "==", todayStr).get();
      const onDutyIds = (attSnap?.docs || []).filter((d) => ["on_duty", "remote"].includes(d.data()?.workStatus ?? d.data()?.status)).map((d) => d.data()?.openId || d.id?.replace(`_${todayStr}`, "")).filter(Boolean);
      candidateAgents = candidateAgents.filter((a) => onDutyIds.includes(a.openId) || onDutyIds.includes(a.id));
    } catch (e) { captureServerError(e, { stage: "autoAssign.dutyLookup" }); }
  }

  if (candidateAgents.length === 0) {
    try { await createNotification({ type: "system", title: "상담 자동 배정 대기", message: `현재 출근 중인 상담원이 없어 ${params.customerName} 고객님의 상담이 미배정 상태입니다.`, targetRoles: ["manager", "president"], branchId: params.branchId ?? null }); } catch (e) { captureServerError(e, { stage: "autoAssign.notifyUnassigned" }); }
    return { assigned: false, assigneeId: null, reason: "no_agent_available" };
  }

  const startOfDay = startOfDayKst();
  let bestAgent = candidateAgents[0], minAssignedCount = Infinity;
  for (const agent of candidateAgents) {
    try {
      const snap = await firestore.collection("consultationRequests").where("assigneeId", "==", agent.openId).where("createdAt", ">=", startOfDay).limit(100).get();
      const count = snap.size;
      if (count < minAssignedCount) { minAssignedCount = count; bestAgent = agent; }
    } catch (e) { captureServerError(e, { stage: "autoAssign.countAgentLeads" }); }
  }

  const now = new Date(), leadRef = firestore.collection("consultationRequests").doc(params.consultationId), usersRef = firestore.collection("users");
  let assignFailedReason: string | null = null;

  await firestore.runTransaction(async (tx) => {
    const leadSnap = await tx.get(leadRef);
    if (!leadSnap.exists) { assignFailedReason = "lead_not_found"; return; }
    const leadData = leadSnap.data(), curStatus = leadData?.status, curStage = leadData?.leadStage;
    if (["cancelled", "completed"].includes(curStatus) || ["lost", "cancelled"].includes(curStage)) { assignFailedReason = "invalid_state_transition"; return; }
    const userSnap = await tx.get(usersRef.where("openId", "==", bestAgent.openId).limit(1));
    const agentDoc = userSnap.docs[0], agentData = agentDoc && agentDoc.exists ? agentDoc.data() : undefined;
    if (!agentDoc?.exists) { assignFailedReason = "agent_not_found"; return; }
    if (agentData?.role !== "agent" || (agentData?.status ?? "active") !== "active") { assignFailedReason = "agent_inactive_or_transferred"; return; }
    const leadBranchId = leadData?.branchId, agentBranchId = agentData?.branchId;
    if (leadBranchId && (!agentBranchId || leadBranchId !== agentBranchId)) { assignFailedReason = "branch_mismatch"; return; }
    const targetStage = "consulting", stageOk = !curStage || canLeadStageTransition(curStage, targetStage);
    tx.update(leadRef, { assigneeId: bestAgent.openId, assignedAt: now, ...(stageOk ? { leadStage: targetStage } : {}), updatedAt: now });
  });
  if (assignFailedReason) {
    if (assignFailedReason === "branch_mismatch") {
      try {
        await createNotification({ type: "system", title: "상담 자동 배정 대기", message: `지점 상담원 배정 실패(${assignFailedReason})로 ${params.customerName} 고객님의 상담이 미배정 상태입니다.`, targetRoles: ["manager", "president"], branchId: params.branchId ?? null });
      } catch (e) { captureServerError(e, { stage: "autoAssign.notifyUnassigned" }); }
    }
    return { assigned: false, assigneeId: null, reason: assignFailedReason };
  }
  try {
    await createAuditLog({ actorId: "system-auto-assign", action: "lead.auto_assigned", entityType: "consultation", entityId: params.consultationId, afterJson: { assigneeId: bestAgent.openId, agentName: bestAgent.name } });
    await createNotification({ type: "lead_claim", title: "신규 상담 배정", message: `${params.customerName} 고객님의 상담이 자동 배정되었습니다.`, recipientId: bestAgent.openId, targetRoles: ["agent"], branchId: params.branchId ?? null });
  } catch (e) { captureServerError(e, { stage: "autoAssign.postAssign" }); }
  return { assigned: true, assigneeId: bestAgent.openId };
}
