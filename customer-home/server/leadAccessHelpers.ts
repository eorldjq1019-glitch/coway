import { TRPCError } from "@trpc/server";
import { canAccessLead } from "../shared/leadAccess.js";
import { getConsultationRequestById } from "./db/crm.js";
import type { ConsultationRequest } from "./db/crmTypes.js";

export type ActorLike = {
  role?: string | null;
  openId?: string | null;
  branchId?: string | null;
  actorRole?: string | null;
  actorOpenId?: string | null;
  actorBranchId?: string | null;
};

export type LeadLike = {
  branchId?: string | null;
  assigneeId?: string | null;
  [key: string]: unknown;
};

/**
 * Checks if actor can access the lead. Returns boolean.
 */
export function checkLeadAccess(
  actor: ActorLike | undefined | null,
  lead: LeadLike
): boolean {
  return canAccessLead({
    actorRole: actor?.actorRole ?? actor?.role ?? "",
    actorOpenId: actor?.actorOpenId ?? actor?.openId ?? "",
    actorBranchId: actor?.actorBranchId ?? actor?.branchId ?? null,
    leadBranchId: (lead as any)?.branchId ?? null,
    leadAssigneeId: lead?.assigneeId ?? null,
  }).allowed;
}

/**
 * Asserts that actor can access the lead.
 * Throws TRPCError FORBIDDEN if not allowed.
 */
export function assertLeadAccess(
  actor: ActorLike | undefined | null,
  lead: LeadLike
): void {
  const check = canAccessLead({
    actorRole: actor?.actorRole ?? actor?.role ?? "",
    actorOpenId: actor?.actorOpenId ?? actor?.openId ?? "",
    actorBranchId: actor?.actorBranchId ?? actor?.branchId ?? null,
    leadBranchId: (lead as any)?.branchId ?? null,
    leadAssigneeId: lead?.assigneeId ?? null,
  });
  if (!check.allowed) {
    throw new TRPCError({ code: "FORBIDDEN", message: check.reason });
  }
}


/**
 * Fetches consultation request by ID and asserts actor access.
 * Throws TRPCError NOT_FOUND if lead doesn't exist, or FORBIDDEN if access denied.
 */
export async function assertLeadAccessById(
  consultationId: string,
  actor: ActorLike | undefined | null
): Promise<ConsultationRequest> {
  const lead = await getConsultationRequestById(consultationId);
  if (!lead) {
    throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
  }
  assertLeadAccess(actor, lead);
  return lead;
}
