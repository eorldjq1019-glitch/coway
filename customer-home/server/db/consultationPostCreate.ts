import { createHash } from "node:crypto";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { createOperatorNotification, listUsers, queueLeadAutomations } from "../db.js";
import { autoAssignLead } from "./autoAssign.js";
import { decryptLeadField, maskDisplayName } from "./leadCrypto.js";
import { getEffectiveLegalDoc } from "./legalDocs.js";
import { recordSyncFailure } from "./syncFailures.js";
import { resolveSoleOrgUnitId } from "./soleOrgUnit.js";

export async function handleFailure(stage: string, consultationId: string, err: unknown) {
  captureServerError(err, { stage, consultationId });
  await recordSyncFailure({ stage, consultationId, message: err instanceof Error ? err.message : String(err) }).catch((e) => {
    captureServerError(e, { stage: "consultations.recordSyncFailure" });
  });
}

export async function getConsentLegalMeta(): Promise<{ consentVersion: string | null; consentTextHash: string | null }> {
  let consentVersion: string | null = null;
  let consentTextHash: string | null = null;
  try {
    const doc = await getEffectiveLegalDoc("privacy_policy");
    if (doc?.version != null) consentVersion = String(doc.version);
    if (doc?.contentMd) consentTextHash = createHash("sha256").update(doc.contentMd).digest("hex");
  } catch (e) {
    console.warn("[consultations.getConsentLegalMeta] Failed to read legal_docs/privacy_policy:", e);
  }
  return { consentVersion, consentTextHash };
}

export async function getTermsLegalMeta(): Promise<{ termsVersion: string | null; termsTextHash: string | null }> {
  let termsVersion: string | null = null;
  let termsTextHash: string | null = null;
  try {
    const doc = await getEffectiveLegalDoc("terms_of_service");
    if (doc?.version != null) termsVersion = String(doc.version);
    if (doc?.contentMd) termsTextHash = createHash("sha256").update(doc.contentMd).digest("hex");
  } catch (e) {
    console.warn("[consultations.getTermsLegalMeta] Failed to read legal_docs/terms_of_service:", e);
  }
  return { termsVersion, termsTextHash };
}

export async function runPostCreateEffects(
  id: string,
  input: { name?: string; branchId?: string | null; [key: string]: any }
): Promise<void> {
  const customerName = input.name ? decryptLeadField(input.name, false) : "고객";

  try {
    const assignResult = await autoAssignLead({ consultationId: id, customerName, branchId: input.branchId });
    let resolvedBranchId: string | null = null;
    if (assignResult?.assigned && assignResult?.assigneeId) {
      const allUsers = await listUsers();
      resolvedBranchId = ((Array.isArray(allUsers) ? allUsers : []).find((u) => u.openId === assignResult.assigneeId) as any)?.branchId || null;
    }
    resolvedBranchId = resolvedBranchId || input.branchId || (await resolveSoleOrgUnitId());
    await firestore.collection("consultationRequests").doc(id).update({
      branchId: resolvedBranchId,
      branchUnassigned: resolvedBranchId ? false : true,
      updatedAt: new Date(),
    });
  } catch (e) {
    await handleFailure("autoAssign", id, e);
  }

  try {
    await queueLeadAutomations(id);
  } catch (e) {
    await handleFailure("leadAutomations", id, e);
  }

  try {
    const users = await listUsers();
    const ops = (Array.isArray(users) ? users : []).filter((u) => u.role === "agent" || u.role === "manager");
    const isPartner = input.source === "partner" || input.source === "partner_application";
    const notifTitle = isPartner ? "새 세컨드잡 지원" : "새 상담 신청";
    const notifMsg = isPartner ? `${maskDisplayName(customerName)}님이 세컨드잡에 지원했습니다.` : `${maskDisplayName(customerName)}님이 상담을 신청했습니다.`;
    await Promise.all(
      ops.map((op) =>
        Promise.resolve(
          createOperatorNotification({
            recipientId: op.openId,
            type: "new_consultation",
            title: notifTitle,
            message: notifMsg,
            entityType: "consultation",
            entityId: String(id),
          })
        ).catch((e) => captureServerError(e, { stage: "consultations.notifyOp", opId: op.openId }))
      )
    );
  } catch (e) {
    await handleFailure("operatorNotify", id, e);
  }
}
