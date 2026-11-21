import { toMs, type ApplicantRow } from "./partnerDashboardCalc.js";

export const APPLICANT_STATUSES = new Set(["pending", "approved", "rejected"]);

export function toApplicantRow(id: string, data: Record<string, unknown>): ApplicantRow {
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
