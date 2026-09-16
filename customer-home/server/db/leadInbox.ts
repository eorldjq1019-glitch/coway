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
