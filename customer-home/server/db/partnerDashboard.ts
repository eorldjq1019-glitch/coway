import type { BranchScope } from "../../shared/branchScope.js";
import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { loadAnalyticsSummary } from "./analyticsSummary.js";
import { DAY_MS, kstMonthStart, summarizeApplicants, toMs } from "./partnerDashboardCalc.js";
import { loadApplicantRowsCached } from "./partnerApplicants.js";

export async function loadPartnerDashboard(scope: BranchScope, nowMs = Date.now()) {
  const { rows, truncated } = await loadApplicantRowsCached(scope);
  const applicantIds = new Set(rows.map((r) => r.id));
  const scopeIdSet = scope.kind === "only" ? new Set(scope.ids) : null;
  const summary = summarizeApplicants(rows, nowMs);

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
  if (scope.kind === "all") {
    try {
      const analytics = await loadAnalyticsSummary({
        app: "partners",
        fromTs: nowMs - 30 * DAY_MS,
        toTs: nowMs,
      });
      visitors = analytics.uniqueVisitors;
      applyStarts = analytics.funnel.find((f) => f.stage === "apply_start")?.count ?? 0;
    } catch {
      console.warn("[partnerDashboard] analytics failed");
      visitors = null;
      applyStarts = null;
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
      applySubmits: summary.sourcesTotal,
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
