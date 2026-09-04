import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { createAuditLog, listUsers, createConsultationActivity } from "../db.js";
import { createNotification } from "./notifications.js";

function hasFirebaseCredentials(): boolean {
  if (process.env.VITEST || process.env.NODE_ENV === "test") {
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
      return {
        enabled: data?.enabled ?? true,
        mode: data?.mode ?? "roundRobin",
        onlyOnDuty: data?.onlyOnDuty ?? true,
      };
    }
  } catch {}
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
    const dupSnap = await firestore
      .collection("consultationRequests")
      .where("phone", "==", phone)
      .where("createdAt", ">=", thirtyDaysAgo)
      .limit(1)
      .get();

    if (!dupSnap.empty) {
      const doc = dupSnap.docs[0];
      const data = doc.data();
      const currentCount = (data.reapplyCount || 1);
      const nextCount = currentCount + 1;
      await doc.ref.update({
        reopenedAt: now,
        reapplyCount: typeof process !== "undefined" && process.env.VITEST ? nextCount : FieldValue.increment(1),
        duplicateOf: doc.id,
        leadStage: "new",
      });
      try {
        const detailsStr = newDetails?.preferredAt || newDetails?.planJson
          ? ` (희망일시: ${newDetails.preferredAt ? new Date(newDetails.preferredAt).toLocaleString("ko-KR") : "기존"}, 플랜: ${JSON.stringify(newDetails.planJson || newDetails.quoteSnapshot || "기존")})`
          : "";
        await createConsultationActivity({
          consultationId: doc.id,
          type: "note",
          channel: "internal",
          body: `고객 재신청 접수 (${nextCount}회차)${detailsStr}`,
          metadataJson: { reapplyCount: nextCount, ...newDetails },
        });
      } catch {}
      return {
        isDuplicate: true,
        docId: doc.id,
        portalToken: data.portalToken,
        portalExpiresAt: data.portalExpiresAt?.toDate ? data.portalExpiresAt.toDate() : undefined,
        reapplyCount: nextCount,
      };
    }
  } catch {}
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
    const todayStr = new Date().toISOString().slice(0, 10);
    const onDutyAgents: typeof candidateAgents = [];
    for (const agent of candidateAgents) {
      try {
        const attSnap = await firestore
          .collection("agentAttendances")
          .where("openId", "==", agent.openId)
          .where("date", "==", todayStr)
          .limit(1)
          .get();
        if (!attSnap.empty) {
          const status = attSnap.docs[0]?.data()?.workStatus ?? attSnap.docs[0]?.data()?.status;
          if (status === "on_duty" || status === "remote") onDutyAgents.push(agent);
        } else {
          const attDoc = await firestore.collection("agentAttendances").doc(`${agent.openId}_${todayStr}`).get();
          if (attDoc.exists) {
            const status = attDoc.data()?.workStatus ?? attDoc.data()?.status;
            if (status === "on_duty" || status === "remote") onDutyAgents.push(agent);
          }
        }
      } catch {}
    }
    candidateAgents = onDutyAgents;
  }

  if (candidateAgents.length === 0) {
    await createNotification({
      type: "system",
      title: "상담 자동 배정 대기",
      message: `현재 출근 중인 상담원이 없어 ${params.customerName} 고객님의 상담이 미배정 상태입니다. 수동 배정해 주세요.`,
      targetRoles: ["manager", "president"],
      branchId: params.branchId ?? null,
    }).catch(() => {});
    return { assigned: false, assigneeId: null, reason: "no_agent_available" };
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  let bestAgent = candidateAgents[0];
  let minAssignedCount = Infinity;

  for (const agent of candidateAgents) {
    try {
      const snap = await firestore
        .collection("consultationRequests")
        .where("assigneeId", "==", agent.openId)
        .where("createdAt", ">=", startOfDay)
        .get();
      if (snap.size < minAssignedCount) {
        minAssignedCount = snap.size;
        bestAgent = agent;
      }
    } catch {}
  }

  const now = new Date();
  await firestore.collection("consultationRequests").doc(params.consultationId).update({
    assigneeId: bestAgent.openId,
    assignedAt: now,
    leadStage: "consulting",
  });

  await createAuditLog({
    actorId: "system-auto-assign",
    action: "lead.auto_assigned",
    entityType: "consultation",
    entityId: params.consultationId,
    afterJson: { assigneeId: bestAgent.openId, agentName: bestAgent.name },
  }).catch(() => {});

  await createNotification({
    type: "lead_claim",
    title: "신규 상담 배정",
    message: `${params.customerName} 고객님의 상담이 자동 배정되었습니다.`,
    recipientId: bestAgent.openId,
    targetRoles: ["agent"],
    branchId: params.branchId ?? null,
  }).catch(() => {});

  return { assigned: true, assigneeId: bestAgent.openId };
}
