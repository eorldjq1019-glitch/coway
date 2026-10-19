import { acquireConsultationLock } from "./consultationLocks.js";
import { createAuditLog } from "./admin.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "./collections.js";
import { isHiddenFromCustomerLeads } from "../leadSourceMatch.js";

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

async function myLeadsByAssignee(openId: string, branchId: string | undefined) {
  let q: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS).where("assigneeId", "==", openId);
  if (branchId) q = q.where("branchId", "==", branchId);
  return q.orderBy("createdAt", "desc").limit(300).get();
}

async function myLeadsByAssignedTo(openId: string, branchId: string | undefined) {
  let q: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS).where("assignedToUserId", "==", openId);
  if (branchId) q = q.where("branchId", "==", branchId);
  return q.orderBy("updatedAt", "desc").limit(300).get();
}

export async function listMyLeadDocs(openId: string, branchId: string | undefined, updatedAfter?: string): Promise<any[]> {
  const [s1, s2] = await Promise.all([myLeadsByAssignee(openId, branchId), myLeadsByAssignedTo(openId, branchId)]);
  const seen = new Set<string>();
  let docs: any[] = [];
  for (const d of [...s1.docs, ...s2.docs]) if (!seen.has(d.id) && !isHiddenFromCustomerLeads(d)) { seen.add(d.id); docs.push(d); }
  const parseT = (d: any) => d.data()?.updatedAt?.toMillis ? d.data().updatedAt.toMillis() : (d.data()?.updatedAt ? new Date(d.data().updatedAt).getTime() : 0);
  const threshold = updatedAfter ? new Date(updatedAfter).getTime() : NaN;
  if (!isNaN(threshold)) docs = docs.filter((d) => parseT(d) > threshold);
  docs.sort((a, b) => parseT(b) - parseT(a));
  return docs.length > 300 ? docs.slice(0, 300) : docs;
}
