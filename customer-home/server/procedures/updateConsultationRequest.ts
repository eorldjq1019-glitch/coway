import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { assertLeadAccessById } from "../leadAccessHelpers.js";
import { txAuditLog } from "../db/txAudit.js";
import { toFirestoreDoc } from "../db/admin.shared.js";
import { contractedAtPatch } from "../../shared/contractedAt.js";
import { assertAssignableUser } from "../db/assignableGuard.js";
import { canChangeAssignee } from "../db/assignPermission.js";

export type UpdateConsultationRequestInput = {
  id: string;
  status?: "new" | "contacted" | "scheduled" | "completed" | "cancelled";
  leadStage?: "new" | "qualified" | "consulting" | "quote_sent" | "installation_review" | "won" | "lost" | "on_hold";
  priority?: "low" | "normal" | "high" | "urgent";
  assigneeId?: string | null;
  assigneeName?: string | null;
  nextActionAt?: string | null;
  slaDueAt?: string | null;
  preferredChannel?: "kakao" | "sms" | "email" | "phone";
  operatorNote?: string | null;
};

export async function runUpdateConsultationRequest(
  input: UpdateConsultationRequestInput,
  ctx: { user?: any }
): Promise<{ success: true }> {
  await assertLeadAccessById(input.id, ctx.user);
  if (input.assigneeId) {
    await assertAssignableUser(input.assigneeId);
  }

  const { id, nextActionAt, slaDueAt, leadStage, assigneeId, assigneeName, ...patch } = input;

  const candidateUpdate: Record<string, any> = {
    ...patch,
    ...(leadStage ? { leadStage } : {}),
    ...(assigneeId !== undefined ? { assigneeId, assignedToUserId: assigneeId } : {}),
    ...(assigneeName !== undefined ? { assigneeName } : {}),
    ...(nextActionAt !== undefined ? { nextActionAt: nextActionAt ? new Date(nextActionAt) : null } : {}),
    ...(slaDueAt !== undefined ? { slaDueAt: slaDueAt ? new Date(slaDueAt) : null } : {}),
  };

  const docRef = firestore.collection("consultationRequests").doc(id);
  const stageActRef = firestore.collection("consultationActivities").doc();
  const assignActRef = firestore.collection("consultationActivities").doc();
  const auditRef = firestore.collection("auditLogs").doc();

  return await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
    const current = (snap.data() as Record<string, any>) || {};

    if (input.assigneeId !== undefined) {
      const currentAssignee = current.assigneeId ?? current.assignedToUserId ?? null;
      const nextAssignee = input.assigneeId ?? null;
      if (currentAssignee !== nextAssignee) {
        const allowed = canChangeAssignee({
          actorRole: ctx.user?.role,
          actorId: ctx.user?.openId,
          currentAssigneeId: currentAssignee,
          nextAssigneeId: nextAssignee,
        });
        if (!allowed) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "담당자 지정·변경은 팀장 이상만 할 수 있습니다.",
          });
        }
      }
    }

    const isAgentPending =
      current.status === "agent_pending_confirmation" ||
      (current.source === "agent" && current.consentState !== "customer_confirmed");

    if (input.status !== undefined && isAgentPending) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "고객이 확인 링크에서 동의해야 확정됩니다.",
        cause: "AGENT_CONSENT_PENDING",
      });
    }

    const changedFields: Record<string, any> = {};

    for (const [key, candVal] of Object.entries(candidateUpdate)) {
      const curVal = current[key];
      if (candVal instanceof Date) {
        const curDate = curVal?.toDate
          ? curVal.toDate()
          : curVal instanceof Date
          ? curVal
          : curVal
          ? new Date(curVal)
          : null;
        if (!curDate || curDate.getTime() !== candVal.getTime()) {
          changedFields[key] = candVal;
        }
      } else if (curVal !== candVal) {
        changedFields[key] = candVal;
      }
    }

    if (Object.keys(changedFields).length === 0) {
      return { success: true };
    }

    const now = new Date();
    const updateDoc: Record<string, any> = {
      ...changedFields,
      updatedAt: Timestamp.fromDate(now),
      ...("leadStage" in changedFields ? contractedAtPatch(current.leadStage, changedFields.leadStage, current.contractedAt, now) : {}),
    };
    tx.update(docRef, toFirestoreDoc(updateDoc));

    const actorId = ctx.user?.openId ?? "firebase-admin";

    if ("leadStage" in changedFields) {
      tx.set(
        stageActRef,
        toFirestoreDoc({
          consultationId: id,
          type: "stage_changed",
          channel: "internal",
          actorId,
          body: `리드 단계를 ${changedFields.leadStage}(으)로 변경했습니다.`,
          metadataJson: { leadStage: changedFields.leadStage },
          createdAt: now,
        })
      );
    }

    if ("assigneeId" in changedFields || "assignedToUserId" in changedFields || "assigneeName" in changedFields) {
      const assigneeName = input.assigneeName;
      tx.set(
        assignActRef,
        toFirestoreDoc({
          consultationId: id,
          type: "assigned",
          channel: "internal",
          actorId,
          body: assigneeName ? `${assigneeName}에게 담당 배정했습니다.` : "담당 배정을 변경했습니다.",
          metadataJson: {
            assigneeId: input.assigneeId ?? null,
            assigneeName: input.assigneeName ?? null,
          },
          createdAt: now,
        })
      );
    }

    txAuditLog(tx, auditRef.id, {
      actorId,
      actorEmail: ctx.user?.email ?? null,
      action: "consultation.update",
      entityType: "consultation_request",
      entityId: String(id),
      afterJson: changedFields,
      createdAt: now,
    });

    return { success: true };
  });
}
