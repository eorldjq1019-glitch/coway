import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { createAuditLog, listUsers, getUserByOpenId } from "../db.js";
import { createNotification } from "./notifications.js";
import { ymdKst, startOfDayKst } from "../../shared/kst.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";

export interface AutoAssignConfig {
  enabled: boolean; mode: "roundRobin" | "leastAssigned"; onlyOnDuty: boolean;
}

export async function getAutoAssignConfig(): Promise<AutoAssignConfig> {
  try {
    const snap = await firestore.collection("systemConfigs").doc("autoAssign").get();
    if (snap?.exists) {
      const data = snap.data();
      return { enabled: data?.enabled ?? true, mode: data?.mode ?? "roundRobin", onlyOnDuty: data?.onlyOnDuty ?? true };
    }
  } catch (e) { captureServerError(e, { stage: "autoAssign.getConfig" }); }
  return { enabled: true, mode: "roundRobin", onlyOnDuty: true };
}

export async function checkDuplicateLead(
  phone: string, now: Date, consultationId?: string
): Promise<{ isDuplicate: boolean; docId?: string; reapplyCount?: number }> {
  try {
    const phoneNorm = normalizePhoneKr(phone);
    if (!phoneNorm) return { isDuplicate: false };
    const dateKey = ymdKst(now);
    const guardRef = firestore.collection("leadGuards").doc(`${phoneNorm}_${dateKey}`);

    return await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(guardRef);
      if (snap?.exists) {
        const exId = snap.data()?.consultationId || snap.data()?.docId;
        if (exId) {
          const cRef = firestore.collection("consultationRequests").doc(exId);
          const cSnap = await tx.get(cRef);
          if (cSnap?.exists) {
            const nextCount = (cSnap.data()?.reapplyCount || 1) + 1;
            tx.update(cRef, { reopenedAt: now, reopenCount: FieldValue.increment(1), reapplyCount: FieldValue.increment(1), duplicateOf: exId });
            return { isDuplicate: true, docId: exId, reapplyCount: nextCount };
          }
        }
      }

      const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
      const q = firestore.collection("consultationRequests")
        .where("phone", "in", [phone, phoneNorm]).where("createdAt", ">=", thirtyDaysAgo).limit(1);
      const dupSnap = await tx.get(q);

      if (dupSnap && !dupSnap.empty) {
        const doc = dupSnap.docs[0];
        const nextCount = (doc.data()?.reapplyCount || 1) + 1;
        tx.update(doc.ref, { reopenedAt: now, reopenCount: FieldValue.increment(1), reapplyCount: FieldValue.increment(1), duplicateOf: doc.id });
        tx.set(guardRef, { phoneNorm, dateKey, consultationId: doc.id, docId: doc.id, createdAt: now });
        return { isDuplicate: true, docId: doc.id, reapplyCount: nextCount };
      }

      if (consultationId) {
        tx.set(guardRef, { phoneNorm, dateKey, consultationId, docId: consultationId, createdAt: now });
      }
      return { isDuplicate: false };
    });
  } catch (e) { captureServerError(e, { stage: "autoAssign.checkDuplicate" }); }
  return { isDuplicate: false };
}

export async function recordLeadGuard(phone: string, consultationId: string, now: Date = new Date()): Promise<void> {
  const phoneNorm = normalizePhoneKr(phone);
  if (!phoneNorm || !consultationId) return;
  const dateKey = ymdKst(now);
  const guardRef = firestore.collection("leadGuards").doc(`${phoneNorm}_${dateKey}`);
  await guardRef.set({ phoneNorm, dateKey, consultationId, docId: consultationId, createdAt: now }, { merge: true });
}

export async function autoAssignLead(params: {
  consultationId: string; customerName: string; branchId?: string | null; currentStatus?: string;
}): Promise<{ assigned: boolean; assigneeId: string | null; reason?: string }> {
  const config = await getAutoAssignConfig();
  if (!config.enabled) return { assigned: false, assigneeId: null, reason: "auto_assign_disabled" };

  const allUsers = await listUsers();
  let candidateAgents = (Array.isArray(allUsers) ? allUsers : []).filter(
    (u) => u.role === "agent" && ((u as any).status ?? "active") === "active"
  );
  if (params.branchId) {
    const branchMatched = candidateAgents.filter((u) => u.branchId === params.branchId);
    if (branchMatched.length > 0) candidateAgents = branchMatched;
  }

  if (config.onlyOnDuty) {
    const todayStr = ymdKst(new Date());
    try {
      const attSnap = await firestore.collection("agentAttendances").where("date", "==", todayStr).get();
      const onDutyIds: string[] = [];
      for (const doc of attSnap?.docs || []) {
        const st = doc.data?.()?.workStatus ?? doc.data?.()?.status;
        if (st === "on_duty" || st === "remote") {
          const openId = doc.data?.()?.openId;
          if (openId && !onDutyIds.includes(openId)) onDutyIds.push(openId);
          const prefix = doc.id?.replace(`_${todayStr}`, "");
          if (prefix && !onDutyIds.includes(prefix)) onDutyIds.push(prefix);
        }
      }
      candidateAgents = candidateAgents.filter((a) => onDutyIds.includes(a.openId) || onDutyIds.includes(a.id));
    } catch (e) { captureServerError(e, { stage: "autoAssign.dutyLookup" }); }
  }

  if (candidateAgents.length === 0) {
    try {
      await createNotification({
        type: "system", title: "상담 자동 배정 대기",
        message: `현재 출근 중인 상담원이 없어 ${params.customerName} 고객님의 상담이 미배정 상태입니다.`,
        targetRoles: ["manager", "president"], branchId: params.branchId ?? null,
      });
    } catch (e) { captureServerError(e, { stage: "autoAssign.notifyUnassigned" }); }
    return { assigned: false, assigneeId: null, reason: "no_agent_available" };
  }

  const startOfDay = startOfDayKst();
  let bestAgent = candidateAgents[0];
  let minAssignedCount = Infinity;

  for (const agent of candidateAgents) {
    try {
      const q = firestore.collection("consultationRequests").where("assigneeId", "==", agent.openId).where("createdAt", ">=", startOfDay).limit(100);
      const snap = await q.get();
      const count = snap.size ?? 0;
      if (count < minAssignedCount) { minAssignedCount = count; bestAgent = agent; }
    } catch (e) { captureServerError(e, { stage: "autoAssign.countAgentLeads" }); }
  }

  const verifiedAgent = await getUserByOpenId(bestAgent.openId);
  if (!verifiedAgent || verifiedAgent.role !== "agent" || ((verifiedAgent as any).status ?? "active") !== "active" || (params.branchId && verifiedAgent.branchId !== params.branchId)) {
    return { assigned: false, assigneeId: null, reason: "agent_inactive_or_transferred" };
  }

  const leadRef = firestore.collection("consultationRequests").doc(params.consultationId);
  const now = new Date();

  let assignFailedReason: string | null = null;
  await firestore.runTransaction(async (tx) => {
    const leadSnap = await tx.get(leadRef);
    if (!leadSnap.exists) {
      assignFailedReason = "lead_not_found";
      return;
    }
    const leadData = leadSnap.data();
    const curStatus = leadData?.status;
    const curStage = leadData?.leadStage;
    if (curStatus === "cancelled" || curStatus === "completed" || curStage === "lost" || curStage === "cancelled") {
      assignFailedReason = "invalid_state_transition";
      return;
    }
    tx.update(leadRef, {
      assigneeId: bestAgent.openId,
      assignedAt: now,
      leadStage: "consulting",
      updatedAt: now,
    });
  });

  if (assignFailedReason) {
    return { assigned: false, assigneeId: null, reason: assignFailedReason };
  }

  try {
    await createAuditLog({
      actorId: "system-auto-assign", action: "lead.auto_assigned", entityType: "consultation",
      entityId: params.consultationId, afterJson: { assigneeId: bestAgent.openId, agentName: bestAgent.name },
    });
  } catch (e) { captureServerError(e, { stage: "autoAssign.auditLog" }); }

  try {
    await createNotification({
      type: "lead_claim", title: "신규 상담 배정",
      message: `${params.customerName} 고객님의 상담이 자동 배정되었습니다.`,
      recipientId: bestAgent.openId, targetRoles: ["agent"], branchId: params.branchId ?? null,
    });
  } catch (e) { captureServerError(e, { stage: "autoAssign.notifyAssigned" }); }

  return { assigned: true, assigneeId: bestAgent.openId };
}
