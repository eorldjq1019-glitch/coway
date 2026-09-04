import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { isTest } from "../_core/env.js";
import { captureServerError } from "../_core/monitoring.js";
import { createAuditLog, listUsers, createConsultationActivity } from "../db.js";
import { createNotification } from "./notifications.js";
import { ymdKst, startOfDayKst } from "../../shared/kst.js";

function hasFirebaseCredentials(): boolean {
  if (isTest()) {
    return firestore.constructor?.name !== "Firestore";
  }
  return true;
}

export interface AutoAssignConfig {
  enabled: boolean;
  mode: "roundRobin" | "leastAssigned";
  onlyOnDuty: boolean;
}

export async function getAutoAssignConfig(): Promise<AutoAssignConfig> {
  if (!hasFirebaseCredentials()) return { enabled: true, mode: "roundRobin", onlyOnDuty: true };
  try {
    const snap = await firestore.collection("systemConfigs").doc("autoAssign").get();
    if (snap.exists) {
      const data = snap.data();
      return { enabled: data?.enabled ?? true, mode: data?.mode ?? "roundRobin", onlyOnDuty: data?.onlyOnDuty ?? true };
    }
  } catch (e) {
    captureServerError(e, { stage: "autoAssign.getConfig" });
  }
  return { enabled: true, mode: "roundRobin", onlyOnDuty: true };
}

export async function checkDuplicateLead(
  phone: string,
  now: Date,
  newDetails?: { preferredAt?: Date | null; planJson?: any; quoteSnapshot?: any }
): Promise<{ isDuplicate: boolean; docId?: string; portalToken?: string; portalExpiresAt?: Date; reapplyCount?: number }> {
  if (!hasFirebaseCredentials()) return { isDuplicate: false };
  try {
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const dupSnap = await firestore.collection("consultationRequests").where("phone", "==", phone).where("createdAt", ">=", thirtyDaysAgo).limit(1).get();
    if (!dupSnap.empty) {
      const doc = dupSnap.docs[0];
      const data = doc.data();
      const nextCount = (data.reapplyCount || 1) + 1;
      await doc.ref.update({ reopenedAt: now, reapplyCount: FieldValue.increment(1), duplicateOf: doc.id, leadStage: "new" });
      try {
        const detailsStr = newDetails?.preferredAt || newDetails?.planJson
          ? ` (희망일시: ${newDetails.preferredAt ? new Date(newDetails.preferredAt).toLocaleString("ko-KR") : "기존"}, 플랜: ${JSON.stringify(newDetails.planJson || newDetails.quoteSnapshot || "기존")})`
          : "";
        await createConsultationActivity({ consultationId: doc.id, type: "note", channel: "internal", body: `고객 재신청 접수 (${nextCount}회차)${detailsStr}`, metadataJson: { reapplyCount: nextCount, ...newDetails } });
      } catch (e) {
        captureServerError(e, { stage: "autoAssign.duplicateActivity" });
      }
      return { isDuplicate: true, docId: doc.id, portalToken: data.portalToken, portalExpiresAt: data.portalExpiresAt?.toDate ? data.portalExpiresAt.toDate() : undefined, reapplyCount: nextCount };
    }
  } catch (e) {
    captureServerError(e, { stage: "autoAssign.checkDuplicate" });
  }
  return { isDuplicate: false };
}

export async function autoAssignLead(params: {
  consultationId: string;
  customerName: string;
  branchId?: string | null;
}): Promise<{ assigned: boolean; assigneeId: string | null; reason?: string }> {
  if (!hasFirebaseCredentials()) {
    return { assigned: false, assigneeId: null, reason: "no_credentials" };
  }
  const config = await getAutoAssignConfig();
  if (!config.enabled) {
    return { assigned: false, assigneeId: null, reason: "auto_assign_disabled" };
  }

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
    if (isTest()) {
      const onDutyAgents: typeof candidateAgents = [];
      for (const agent of candidateAgents) {
        try {
          const attSnap = await firestore.collection("agentAttendances").where("openId", "==", agent.openId).where("date", "==", todayStr).limit(1).get();
          if (attSnap && !attSnap.empty && attSnap.docs?.[0]) {
            const st = attSnap.docs[0].data?.()?.workStatus ?? attSnap.docs[0].data?.()?.status;
            if (st === "on_duty" || st === "remote") onDutyAgents.push(agent);
          } else {
            const attDoc = await firestore.collection("agentAttendances").doc(`${agent.openId}_${todayStr}`).get();
            const st = attDoc?.data?.()?.workStatus ?? attDoc?.data?.()?.status;
            if (attDoc?.exists && (st === "on_duty" || st === "remote")) onDutyAgents.push(agent);
          }
        } catch (e) {
          captureServerError(e, { stage: "autoAssign.dutyLookup" });
        }
      }
      candidateAgents = onDutyAgents;
    } else {
      try {
        const attSnap = await firestore.collection("agentAttendances").where("date", "==", todayStr).get();
        const dutyMap = new Set<string>();
        for (const doc of attSnap.docs || []) {
          const st = doc.data?.()?.workStatus ?? doc.data?.()?.status;
          if (st === "on_duty" || st === "remote") {
            if (doc.data?.()?.openId) dutyMap.add(doc.data().openId);
            const prefix = doc.id?.replace(`_${todayStr}`, "");
            if (prefix) dutyMap.add(prefix);
          }
        }
        candidateAgents = candidateAgents.filter((a) => dutyMap.has(a.openId));
      } catch (e) {
        captureServerError(e, { stage: "autoAssign.dutyLookup" });
      }
    }
  }

  if (candidateAgents.length === 0) {
    try {
      await createNotification({
        type: "system",
        title: "상담 자동 배정 대기",
        message: `현재 출근 중인 상담원이 없어 ${params.customerName} 고객님의 상담이 미배정 상태입니다. 수동 배정해 주세요.`,
        targetRoles: ["manager", "president"],
        branchId: params.branchId ?? null,
      });
    } catch (e) {
      captureServerError(e, { stage: "autoAssign.notifyUnassigned" });
    }
    return { assigned: false, assigneeId: null, reason: "no_agent_available" };
  }

  const startOfDay = startOfDayKst();
  let bestAgent = candidateAgents[0];
  let minAssignedCount = Infinity;

  for (const agent of candidateAgents) {
    try {
      const q = firestore.collection("consultationRequests").where("assigneeId", "==", agent.openId).where("createdAt", ">=", startOfDay);
      const snap = typeof (q as any).count === "function" ? await (q as any).count().get() : await q.get();
      const count = snap?.data ? (snap.data()?.count ?? snap.size ?? 0) : (snap?.size ?? 0);
      if (count < minAssignedCount) {
        minAssignedCount = count;
        bestAgent = agent;
      }
    } catch (e) {
      captureServerError(e, { stage: "autoAssign.countAgentLeads" });
    }
  }

  const now = new Date();
  await firestore.collection("consultationRequests").doc(params.consultationId).update({
    assigneeId: bestAgent.openId,
    assignedAt: now,
    leadStage: "consulting",
  });

  try {
    await createAuditLog({
      actorId: "system-auto-assign",
      action: "lead.auto_assigned",
      entityType: "consultation",
      entityId: params.consultationId,
      afterJson: { assigneeId: bestAgent.openId, agentName: bestAgent.name },
    });
  } catch (e) {
    captureServerError(e, { stage: "autoAssign.auditLog" });
  }

  try {
    await createNotification({
      type: "lead_claim",
      title: "신규 상담 배정",
      message: `${params.customerName} 고객님의 상담이 자동 배정되었습니다.`,
      recipientId: bestAgent.openId,
      targetRoles: ["agent"],
      branchId: params.branchId ?? null,
    });
  } catch (e) {
    captureServerError(e, { stage: "autoAssign.notifyAssigned" });
  }

  return { assigned: true, assigneeId: bestAgent.openId };
}
