import crypto from "crypto";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { createAuditLog, listUsers } from "../db.js";
import { createNotification } from "./notifications.js";
import { ymdKst, startOfDayKst, hhmmKst } from "../../shared/kst.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";
import { canLeadStageTransition } from "../../shared/consultationTransitions.js";
import { contractedAtPatch } from "../../shared/contractedAt.js";
import { checkPhoneRateGuard } from "./rateGuard.js";
import { toFirestoreDoc } from "./admin.shared.js";
import { stripUndefined } from "../../shared/stripUndefined.js";
import { isTestAccountEmail } from "../../shared/testAccount.js";
import { encryptLeadField, computePhoneHash, maskDisplayName } from "./leadCrypto.js";
import { sealTokenFields } from "./leadTokenSeal.js";
import { getSlaMinutes } from "./slaConfig.js";
import { isWithinWorkHours } from "./workHours.js";
import { pickAssignCandidates } from "./assignCandidates.js"; import { isOnLeave } from "../../shared/leavePeriod.js";
import { findLegacyLeadIdOutsideTx, findDuplicateInTx, checkDuplicateLead, recordLeadGuard } from "./autoAssign.dedup.js";

export { checkDuplicateLead, recordLeadGuard };

export interface AutoAssignConfig { enabled: boolean; mode: "roundRobin" | "leastAssigned"; onlyOnDuty: boolean; workStart?: string; workEnd?: string; }

export async function getAutoAssignConfig(): Promise<AutoAssignConfig> {
  try {
    const sysSnap = await firestore.collection("systemConfigurations").doc("autoAssign").get();
    if (sysSnap?.exists) {
      const d = sysSnap.data();
      const vj = d?.valueJson;
      if (vj && (typeof vj.enabled === "boolean" || typeof vj.onlyOnDuty === "boolean")) {
        const mode = vj.mode === "roundRobin" || vj.mode === "leastAssigned" ? vj.mode : "roundRobin";
        return {
          enabled: typeof vj.enabled === "boolean" ? vj.enabled : true,
          mode,
          onlyOnDuty: typeof vj.onlyOnDuty === "boolean" ? vj.onlyOnDuty : true,
          workStart: typeof vj.workStart === "string" ? vj.workStart : undefined,
          workEnd: typeof vj.workEnd === "string" ? vj.workEnd : undefined,
        };
      }
      if (typeof d?.enabled === "boolean" || typeof d?.onlyOnDuty === "boolean") {
        const mode = d.mode === "roundRobin" || d.mode === "leastAssigned" ? d.mode : "roundRobin";
        return {
          enabled: typeof d.enabled === "boolean" ? d.enabled : true,
          mode,
          onlyOnDuty: typeof d.onlyOnDuty === "boolean" ? d.onlyOnDuty : true,
        };
      }
    }
    const snap = await firestore.collection("systemConfigs").doc("autoAssign").get();
    if (snap?.exists) { const d = snap.data(); return { enabled: d?.enabled ?? true, mode: d?.mode ?? "roundRobin", onlyOnDuty: d?.onlyOnDuty ?? true }; }
  } catch (e) { captureServerError(e, { stage: "autoAssign.getConfig" }); }
  return { enabled: true, mode: "roundRobin", onlyOnDuty: true };
}

export async function createConsultationAtomic(input: any): Promise<{
  id: string; isDuplicate: boolean; portalToken?: string; portalExpiresAt?: Date; confirmationToken?: string;
}> {
  const now = input.now || new Date(), phone = input.phone, phoneNorm = normalizePhoneKr(phone);
  if (!phoneNorm) throw new TRPCError({ code: "BAD_REQUEST", message: "유효하지 않은 전화번호입니다." });
  const phoneHash = computePhoneHash(phoneNorm);
  const dateKey = ymdKst(now), guardRef = firestore.collection("leadGuards").doc(`${phoneHash}_${dateKey}`);
  const consultationId = input.idempotencyKey || crypto.randomUUID(), consultRef = firestore.collection("consultationRequests").doc(consultationId);
  const effectiveSource = input.source || "home_tour", isAgent = effectiveSource === "agent";
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000), legacyDocId = await findLegacyLeadIdOutsideTx(phoneNorm, thirtyDaysAgo, !isAgent, effectiveSource);

  const slaMinutes = await getSlaMinutes(input.priority);
  const result = await firestore.runTransaction(async (tx) => {
    const dup = await findDuplicateInTx(tx, phoneHash, phoneNorm, now, guardRef, legacyDocId, effectiveSource);
    if (dup.isDuplicate && dup.docId) return { id: dup.docId, isDuplicate: true };

    if (!isAgent) {
      const rateRes = await checkPhoneRateGuard(phone, now.getTime(), undefined, tx);
      if (!rateRes.allowed) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "너무 자주 신청하셨습니다. 10분 후 다시 시도해 주세요." });
    }
    const portalToken = crypto.randomBytes(24).toString("base64url"), portalExpiresAt = new Date(now.getTime() + 30 * 86400000), confirmationToken = input.confirmationToken || crypto.randomBytes(16).toString("base64url");
    const completionToken = crypto.randomBytes(24).toString("base64url"), customerToken = crypto.randomBytes(24).toString("base64url"), slaDueAt = new Date(now.getTime() + slaMinutes * 60000);
    const preferredAt = input.preferredAt instanceof Date ? input.preferredAt : input.preferredAt ? new Date(input.preferredAt) : new Date(now.getTime() + 24 * 3600000);

    let finalChannel = input.preferredChannel || "phone";
    if (input.preferredContactMethod === "카카오톡") finalChannel = "kakao";
    else if (input.preferredContactMethod === "문자 메시지") finalChannel = "sms";
    const contactPreference = input.contactPreference || { mode: input.preferredContactMethod === "전화" || finalChannel === "phone" ? "call" : "no-call", channels: [finalChannel] };
    if (contactPreference.mode === "no-call") finalChannel = (contactPreference.channels?.find((c: any) => c !== "phone") || "sms") as any;

    const initialStatus = input.status === "agent_pending_confirmation" ? "agent_pending_confirmation" : (input.status === "remote-request" ? "remote-request" : "new");
    const docData: Record<string, any> = sealTokenFields({
      name: encryptLeadField(input.name), phone: encryptLeadField(input.phone), phoneHash, email: input.email ? encryptLeadField(input.email.trim().toLowerCase()) : null,
      preferredAt, preferredTime: input.preferredTime ?? null, preferredTimeSlot: input.preferredTimeSlot ?? null,
      preferredContactMethod: input.preferredContactMethod ?? "전화", preferredDays: input.preferredDays ?? null,
      preferredChannel: finalChannel, contactPreference, portalToken, portalExpiresAt, confirmationToken, completionToken, customerToken,
      slaDueAt, status: initialStatus, leadStage: "new", priority: input.priority ?? "normal",
      source: effectiveSource,
      partnerApprovalStatus: input.partnerApprovalStatus ?? (effectiveSource === "partner_application" ? "pending" : null),
      referralCode: input.referralCode ?? null, issuedReferralCode: null, ipHash: input.ipHash ?? null, intakeIntent: input.intakeIntent ?? null,
      utmSource: input.utmSource ?? null, utmMedium: input.utmMedium ?? null, utmCampaign: input.utmCampaign ?? null,
      assignedToUserId: input.assignedToUserId ?? null, resultType: null, lastContactedAt: null, nextFollowUpAt: null, noResponseCount: 0,
      ...(isAgent ? { consent: false, consentState: "agent_asserted", agentConfirmExpiresAt: new Date(now.getTime() + 72 * 3600000), consentAgreedAt: null, consentAt: null, consentVersion: null, consentTextHash: null } : { consentAgreedAt: now, consentAt: now, consentVersion: input.consentVersion ?? null, consentTextHash: input.consentTextHash ?? null }),
      marketingConsentAt: input.marketingConsent ? now : null, nightConsentAt: input.nightConsent ? now : null,
      planJson: input.planJson || { productIds: [], monthlyTotal: 0 }, sourceToken: input.sourceToken ?? null, agent: input.agent ?? null,
      origin: input.origin || (effectiveSource === "agent" ? "agent" : "home_tour"), contractReadiness: "consultation", timezone: input.timezone || "Asia/Seoul",
      reapplyCount: 1, idempotencyKey: consultationId, createdAt: now, updatedAt: now, branchId: input.branchId ?? null,
    });
    if (input.quoteSnapshot != null) docData.quoteSnapshot = input.quoteSnapshot;
    if (input.specialCode != null && input.specialCode.trim().length > 0) docData.specialCode = input.specialCode.trim();

    if (dup.guardFiltered) tx.set(guardRef, { consultationId, phoneHash, dateKey, createdAt: now });
    else tx.create(guardRef, { consultationId, phoneHash, dateKey, createdAt: now });
    tx.create(consultRef, toFirestoreDoc(stripUndefined(docData)));
    return { id: consultationId, isDuplicate: false, portalToken, portalExpiresAt, confirmationToken };
  });
  if (!result.isDuplicate) {
    try { const lv = await import("./leadVault.js"); await lv.saveVaultInline(lv.saveVaultForConsultation(result.id)); } catch { /* import 실패 포함 — 10분 채우기가 맡는다 */ }
  }
  return result;
}

export async function autoAssignLead(params: {
  consultationId: string; customerName: string; branchId?: string | null; currentStatus?: string; notifyWhenNoAgent?: boolean;
}): Promise<{ assigned: boolean; assigneeId: string | null; reason?: string }> {
  const config = await getAutoAssignConfig();
  if (!config.enabled) return { assigned: false, assigneeId: null, reason: "auto_assign_disabled" };

  if (!isWithinWorkHours(hhmmKst(), config.workStart, config.workEnd)) {
    try {
      await firestore.collection("consultationRequests").doc(params.consultationId).set({ pendingAutoAssign: true, pendingAutoAssignAt: new Date() }, { merge: true });
    } catch (e) { captureServerError(e, { stage: "autoAssign.markPendingOutsideWorkHours" }); }
    return { assigned: false, assigneeId: null, reason: "outside_work_hours" };
  }

  const allUsers = await listUsers();
  const todayStr = ymdKst(new Date());
  let onDutyIds: string[] = [];
  if (config.onlyOnDuty) {
    try {
      const attSnap = await firestore.collection("agentAttendances").where("date", "==", todayStr).get();
      onDutyIds = (attSnap?.docs || []).filter((d) => ["on_duty", "remote"].includes(d.data()?.workStatus ?? d.data()?.status)).map((d) => d.data()?.openId || d.id?.replace(`_${todayStr}`, "")).filter(Boolean);
    } catch (e) { captureServerError(e, { stage: "autoAssign.dutyLookup" }); }
  }

  const { candidates: candidateAgents, basis } = pickAssignCandidates({
    users: allUsers as any, onDutyIds, branchId: params.branchId, todayKst: todayStr, preferOnDuty: config.onlyOnDuty,
  });

  if (candidateAgents.length === 0) {
    if (params.notifyWhenNoAgent !== false) {
      try { await createNotification({ type: "system", title: "상담 자동 배정 대기", message: "배정할 수 있는 상담원이 없습니다(전원 휴가이거나 상담원 계정 없음)", targetRoles: ["manager", "branch_manager", "president"], branchId: params.branchId ?? null }); } catch (e) { captureServerError(e, { stage: "autoAssign.notifyUnassigned" }); }
    }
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
    const txToday = ymdKst(now);
    const txOnLeave = isOnLeave(agentData?.assignPauseFrom, agentData?.assignPausedUntil, txToday);
    const txSysOrTest = agentData?.systemAccount === true || isTestAccountEmail(agentData?.email);
    if (agentData?.role !== "agent" || (agentData?.status ?? "active") !== "active" || txSysOrTest || txOnLeave) { assignFailedReason = "agent_inactive_or_transferred"; return; }
    const leadBranchId = leadData?.branchId, agentBranchId = agentData?.branchId;
    if (leadBranchId && (!agentBranchId || leadBranchId !== agentBranchId)) { assignFailedReason = "branch_mismatch"; return; }
    const targetStage = "consulting", stageOk = !curStage || canLeadStageTransition(curStage, targetStage);
    tx.update(leadRef, { assigneeId: bestAgent.openId, assignedAt: now, ...(stageOk ? { leadStage: targetStage, ...contractedAtPatch(curStage, targetStage, leadData?.contractedAt, now) } : {}), updatedAt: now });
  });
  if (assignFailedReason) {
    if (assignFailedReason === "branch_mismatch") {
      try {
        await createNotification({ type: "system", title: "상담 자동 배정 대기", message: `지점 상담원 배정 실패(${assignFailedReason})로 ${maskDisplayName(params.customerName)} 고객님의 상담이 미배정 상태입니다.`, targetRoles: ["manager", "branch_manager", "president"], branchId: params.branchId ?? null });
      } catch (e) { captureServerError(e, { stage: "autoAssign.notifyUnassigned" }); }
    }
    return { assigned: false, assigneeId: null, reason: assignFailedReason };
  }
  try {
    await createAuditLog({ actorId: "system-auto-assign", action: "lead.auto_assigned", entityType: "consultation", entityId: params.consultationId, afterJson: { assigneeId: bestAgent.openId, agentName: bestAgent.name, basis } });
    await createNotification({ type: "lead_claim", title: "신규 상담 배정", message: `${maskDisplayName(params.customerName)} 고객님의 상담이 자동 배정되었습니다.`, recipientId: bestAgent.openId, targetRoles: ["agent"], branchId: params.branchId ?? null });
  } catch (e) { captureServerError(e, { stage: "autoAssign.postAssign" }); }
  return { assigned: true, assigneeId: bestAgent.openId };
}
