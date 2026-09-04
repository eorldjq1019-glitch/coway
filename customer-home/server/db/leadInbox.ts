import { acquireConsultationLock } from "./consultationLocks.js";
import { createAuditLog } from "./admin.js";

export async function claimLeadWithLock(
  consultationId: string,
  actorId: string,
  actorName: string,
  actorEmail?: string | null
) {
  const result = await acquireConsultationLock(consultationId, actorId, actorName, {
    assignLead: true,
  });

  if (result.isLocked) {
    throw new Error(`이미 다른 상담원(${result.lockedBy.name || "담당자"})이 선점 중입니다.`);
  }

  await createAuditLog({
    actorId,
    actorEmail: actorEmail ?? null,
    action: "lead.claim",
    entityType: "consultation",
    entityId: consultationId,
    afterJson: {
      assigneeId: actorId,
      lockedBy: result.lockedBy,
    },
  });

  return {
    id: consultationId,
    assigneeId: actorId,
    lockedBy: result.lockedBy,
  };
}
