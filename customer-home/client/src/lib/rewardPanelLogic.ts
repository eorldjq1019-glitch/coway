import { canPickReferralPartner } from "./adminUiPerms";
import { normalizeRole } from "@shared/roles";
import { ymdKst, hhmmKst } from "@shared/kst";

export type PanelMode = "hidden" | "info" | "requestForm" | "approveActions" | "cancelAction";

export interface RewardLeadInfo {
  track?: "contract" | "referral" | null;
  eligibleStage?: boolean;
  rewardStatus?: string | null;
  contractNoLast4?: string | null;
  rewardContractDate?: string | null;
  rewardContractMonth?: string | null;
  rewardPayableMonth?: string | null;
  rewardRequestedBy?: string | null;
  rewardApprovedBy?: string | null;
  rewardVoidReason?: string | null;
  rewardTrackRequested?: "contract" | "referral" | null;
  rewardTrackReason?: string | null;
  intakeIntent?: string | null;
}

export function isContractNoInputValid(raw?: string | null): boolean {
  if (typeof raw !== "string") return false;
  const cleaned = raw.normalize("NFKC").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return cleaned.length >= 6 && cleaned.length <= 30;
}

export function isReasonValid(r?: string | null): boolean {
  if (typeof r !== "string") return false;
  const trimmed = r.trim();
  return trimmed.length >= 2 && trimmed.length <= 200;
}

export function isTrackReasonValid(requestedTrack?: string | null, reason?: string | null): boolean {
  if (requestedTrack !== "contract") return true;
  if (typeof reason !== "string") return false;
  const trimmed = reason.trim();
  return trimmed.length >= 5 && trimmed.length <= 200;
}

export function defaultApproveTrack(item?: { rewardTrackRequested?: string | null } | null): "contract" | "referral" {
  return item?.rewardTrackRequested === "contract" ? "contract" : "referral";
}

export function panelMode(
  info?: RewardLeadInfo | null,
  role?: string | null,
  myOpenId?: string | null
): PanelMode {
  if (!info || !info.track) {
    return "hidden";
  }
  const status = info.rewardStatus ?? null;
  if ((status === null || status === "void") && Boolean(info.eligibleStage)) {
    return "requestForm";
  }
  const isManagerOrAbove = canPickReferralPartner(role);
  const normalized = normalizeRole(role);
  const isPresident = normalized === "president" || normalized === "super_admin";
  if (status === "requested" && isManagerOrAbove) {
    const isSelf = Boolean(myOpenId && info.rewardRequestedBy && myOpenId === info.rewardRequestedBy);
    if (!isSelf || isPresident) {
      return "approveActions";
    }
  }
  if (status === "approved" && isManagerOrAbove) {
    return "cancelAction";
  }
  return "info";
}

export function formatKstDateTime(iso?: string | null): string {
  if (!iso) return "-";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "-";
    const ymd = ymdKst(d);
    const hm = hhmmKst(d);
    return `${ymd} ${hm.slice(0, 2)}:${hm.slice(2, 4)}`;
  } catch {
    return "-";
  }
}
