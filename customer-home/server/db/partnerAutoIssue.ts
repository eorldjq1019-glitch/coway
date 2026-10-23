import { firestore } from "../_core/firestore.js";
import { listFeatureFlags } from "./featureFlags.js";
import { withIndexFallback } from "./indexFallback.js";
import { approvePartnerWithPortal } from "./partnerApproval.js";
import { createOperatorNotification } from "./admin.notifications.js";
import { captureServerError } from "../_core/monitoring.js";

export async function queryPendingPartnersPrimary(enabledAt: Date) {
  const snap = await firestore
    .collection("consultationRequests")
    .where("partnerApprovalStatus", "==", "pending")
    .where("createdAt", ">=", enabledAt)
    .orderBy("createdAt", "asc")
    .limit(50)
    .get();
  return snap.docs;
}

export async function queryPendingPartnersFallback(enabledAt: Date) {
  const snap = await firestore
    .collection("consultationRequests")
    .where("partnerApprovalStatus", "==", "pending")
    .limit(500)
    .get();

  const enabledTime = enabledAt.getTime();
  const validDocs = snap.docs.filter((doc) => {
    const ca = doc.data()?.createdAt;
    const d = ca?.toDate ? ca.toDate() : (ca instanceof Date ? ca : (ca ? new Date(ca) : null));
    return d ? d.getTime() >= enabledTime : false;
  });

  validDocs.sort((a, b) => {
    const caA = a.data()?.createdAt;
    const caB = b.data()?.createdAt;
    const timeA = caA?.toDate ? caA.toDate().getTime() : (caA instanceof Date ? caA.getTime() : (caA ? new Date(caA).getTime() : 0));
    const timeB = caB?.toDate ? caB.toDate().getTime() : (caB instanceof Date ? caB.getTime() : (caB ? new Date(caB).getTime() : 0));
    return timeA - timeB;
  });

  return validDocs.slice(0, 50);
}

async function getTargetOperatorIds(): Promise<string[]> {
  try {
    const snap = await firestore.collection("users").limit(500).get();
    return snap.docs
      .map((d) => {
        const data = d.data() || {};
        return {
          id: (data.openId as string) || (data.id as string) || d.id,
          role: data.role as string,
        };
      })
      .filter((u) => u.role === "president" || u.role === "super_admin")
      .map((u) => u.id);
  } catch (err) {
    captureServerError(err, { stage: "partnerAutoIssue.getTargetOperatorIds" });
    return [];
  }
}

export async function autoIssuePendingPartners(
  params: { now?: Date } = {}
): Promise<{ issued: number; skipped: number | "off"; failed: number }> {
  const flags = await listFeatureFlags();
  const flag = flags.find((f) => f.key === "partner_code_auto_issue");
  if (!flag?.isEnabled || !flag?.enabledAt) {
    return { issued: 0, skipped: "off", failed: 0 };
  }

  const enabledAt = flag.enabledAt instanceof Date ? flag.enabledAt : new Date(flag.enabledAt);

  const docs = await withIndexFallback(
    () => queryPendingPartnersPrimary(enabledAt),
    () => queryPendingPartnersFallback(enabledAt),
    "partnerAutoIssue"
  );

  let issued = 0;
  let skipped = 0;
  let failed = 0;

  for (const doc of docs) {
    const data = doc.data() ?? {};
    if (data.source !== "partner_application") {
      skipped++;
      continue;
    }

    try {
      const branchId = (data.branchId as string) || "main";
      const res = await approvePartnerWithPortal({
        consultationId: doc.id,
        branchId,
        actorId: "system:auto-issue",
        mode: "auto",
        enabledAt,
      });

      if (res.newlyApproved) {
        issued++;
      } else {
        skipped++;
      }
    } catch (err) {
      captureServerError(err, { stage: "partnerAutoIssue.processDoc", docId: doc.id });
      failed++;
    }
  }

  if (issued > 0) {
    try {
      const recipientIds = await getTargetOperatorIds();
      await Promise.all(
        recipientIds.map((recipientId) =>
          createOperatorNotification({
            recipientId,
            type: "system",
            title: "세컨드잡 회원 자동 발급",
            message: `${issued}명 자동 발급 — 포털 링크 문자는 세컨드잡 지원자 화면에서 보내 주세요`,
            entityType: "partner_auto_issue",
          }).catch((err) => {
            captureServerError(err, { stage: "partnerAutoIssue.notifyOp", recipientId });
          })
        )
      );
    } catch (err) {
      captureServerError(err, { stage: "partnerAutoIssue.notifyOperators" });
    }
  }

  return { issued, skipped, failed };
}
