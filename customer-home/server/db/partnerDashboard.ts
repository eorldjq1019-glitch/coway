import type { BranchScope } from "../../shared/branchScope.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "./collections.js";
import { Timestamp } from "firebase-admin/firestore";
import { loadAnalyticsSummary } from "./analyticsSummary.js";
import { isPartnerApplication } from "../leadSourceMatch.js";
import {
  DAY_MS,
  kstMonthStart,
  summarizeApplicants,
  toMs,
  type ApplicantRow,
} from "./partnerDashboardCalc.js";

const APPLICANT_STATUSES = new Set(["pending", "approved", "rejected"]);

function toApplicantRow(id: string, data: Record<string, unknown>): ApplicantRow {
  return {
    id,
    name: data.name,
    status: data.status,
    partnerApprovalStatus: data.partnerApprovalStatus,
    createdAtMs: toMs(data.createdAt),
    firstContactAt: data.firstContactAt ?? null,
    lastContactedAt: data.lastContactedAt ?? null,
    nextFollowUpAtMs: toMs(data.nextFollowUpAt),
    utmSource: data.utmSource,
    referralCode: data.referralCode,
  };
}

export async function loadPartnerDashboard(scope: BranchScope, nowMs = Date.now()) {
  const applicantMap = new Map<string, ApplicantRow>();
  let truncated = false;

  if (scope.kind === "all") {
    const snap = await firestore
      .collection(CONSULTATIONS)
      .where("partnerApprovalStatus", "in", ["pending", "approved", "rejected"])
      .limit(3000)
      .get();
    if (snap.size >= 3000) truncated = true;
    for (const doc of snap.docs) {
      const data = doc.data() as Record<string, unknown>;
      if (isPartnerApplication(data) && !data.isPurged) {
        applicantMap.set(doc.id, toApplicantRow(doc.id, data));
      }
    }
  } else if (scope.ids.length > 0) {
    const chunks: string[][] = [];
    for (let i = 0; i < scope.ids.length; i += 10) {
      chunks.push(scope.ids.slice(i, i + 10));
    }
    const snaps = await Promise.all(
      chunks.map((chunk) =>
        firestore.collection(CONSULTATIONS).where("branchId", "in", chunk).limit(3000).get(),
      ),
    );
    for (const snap of snaps) {
      if (snap.size >= 3000) truncated = true;
      for (const doc of snap.docs) {
        const data = doc.data() as Record<string, unknown>;
        if (
          typeof data.partnerApprovalStatus === "string" &&
          APPLICANT_STATUSES.has(data.partnerApprovalStatus) &&
          isPartnerApplication(data) &&
          !data.isPurged
        ) {
          applicantMap.set(doc.id, toApplicantRow(doc.id, data));
        }
      }
    }
  }

  const applicantIds = new Set(applicantMap.keys());
  const scopeIdSet = scope.kind === "only" ? new Set(scope.ids) : null;
  const summary = summarizeApplicants(Array.from(applicantMap.values()), nowMs);

  let docsPending = 0;
  try {
    const snap = await firestore
      .collection("partner_documents")
      .where("status", "==", "submitted")
      .limit(1000)
      .get();
    if (scope.kind === "all") {
      docsPending = snap.size;
    } else {
      for (const doc of snap.docs) {
        const d = doc.data() as Record<string, unknown>;
        if (typeof d.partnerId === "string" && applicantIds.has(d.partnerId)) {
          docsPending += 1;
        }
      }
    }
  } catch {
    console.warn("[partnerDashboard] docs failed");
    docsPending = 0;
  }

  let approvedThisMonth = 0;
  try {
    const snap = await firestore
      .collection("referralCodes")
      .where("createdAt", ">=", Timestamp.fromMillis(kstMonthStart(nowMs)))
      .limit(1000)
      .get();
    for (const doc of snap.docs) {
      const d = doc.data() as Record<string, unknown>;
      if (typeof d.ownerConsultationId !== "string" || !d.ownerConsultationId.trim()) continue;
      if (scopeIdSet && (typeof d.branchId !== "string" || !scopeIdSet.has(d.branchId))) continue;
      approvedThisMonth += 1;
    }
  } catch {
    console.warn("[partnerDashboard] codes failed");
    approvedThisMonth = 0;
  }

  let visitors: number | null = null;
  let applyStarts: number | null = null;
  let applySubmits: number | null = null;
  if (scope.kind === "all") {
    try {
      const analytics = await loadAnalyticsSummary({
        app: "partners",
        fromTs: nowMs - 30 * DAY_MS,
        toTs: nowMs,
      });
      visitors = analytics.uniqueVisitors;
      applyStarts = analytics.funnel.find((f) => f.stage === "apply_start")?.count ?? 0;
      applySubmits = analytics.funnel.find((f) => f.stage === "apply_submit")?.count ?? 0;
    } catch {
      console.warn("[partnerDashboard] analytics failed");
      visitors = null;
      applyStarts = null;
      applySubmits = null;
    }
  }

  let contentUpdatedAt: string | null = null;
  try {
    const snap = await firestore
      .collection("contentItems")
      .where("locale", "==", "ko")
      .limit(1000)
      .get();
    let maxMs: number | null = null;
    for (const doc of snap.docs) {
      const ms = toMs((doc.data() as Record<string, unknown>).updatedAt);
      if (ms !== null && (maxMs === null || ms > maxMs)) maxMs = ms;
    }
    contentUpdatedAt = maxMs !== null ? new Date(maxMs).toISOString() : null;
  } catch {
    console.warn("[partnerDashboard] content failed");
    contentUpdatedAt = null;
  }

  let activeCampaigns = 0;
  try {
    const [c1, c2] = await Promise.all([
      firestore.collection("campaigns").where("enabled", "==", true).limit(500).get(),
      firestore.collection("partnerCampaigns").where("isActive", "==", true).limit(500).get(),
    ]);
    activeCampaigns = c1.size + c2.size;
  } catch {
    console.warn("[partnerDashboard] campaigns failed");
    activeCampaigns = 0;
  }

  let complianceOpen: number | null = scope.kind === "all" ? 0 : null;
  if (scope.kind === "all") {
    try {
      const snap = await firestore
        .collection("compliance_flags")
        .where("status", "in", ["flagged", "held"])
        .limit(200)
        .get();
      complianceOpen = snap.size;
    } catch {
      console.warn("[partnerDashboard] compliance failed");
      complianceOpen = 0;
    }
  }

  return {
    ...summary,
    docsPending,
    approvedThisMonth,
    funnel30: {
      visitors,
      applyStarts,
      applySubmits,
      approved: summary.approved30,
    },
    contentUpdatedAt,
    activeCampaigns,
    complianceOpen,
    truncated,
    scope: scope.kind,
    generatedAt: new Date(nowMs).toISOString(),
  };
}
