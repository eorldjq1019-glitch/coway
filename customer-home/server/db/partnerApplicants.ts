import type { BranchScope } from "../../shared/branchScope.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "./collections.js";
import { isPartnerApplication } from "../leadSourceMatch.js";
import { cachedRead } from "./readCache.js";
import type { ApplicantRow } from "./partnerDashboardCalc.js";
import { APPLICANT_STATUSES, toApplicantRow } from "./partnerDashboardRows.js";

export function dashboardScopeKey(scope: BranchScope): string {
  return scope.kind === "all" ? "all" : `only:${[...scope.ids].sort().join(",")}`;
}

export async function loadApplicantRows(scope: BranchScope): Promise<{ rows: ApplicantRow[]; truncated: boolean }> {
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

  return { rows: Array.from(applicantMap.values()), truncated };
}

// 현황 요약과 추이 그래프가 1분 안에 같은 지원서를 두 번 읽지 않게 한다(읽기 예산).
export function loadApplicantRowsCached(scope: BranchScope) {
  return cachedRead(`partnerDashboard:applicants:${dashboardScopeKey(scope)}`, 60_000, () => loadApplicantRows(scope));
}
