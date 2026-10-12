import { TRPCError } from "@trpc/server";
import { canAccessLead } from "../shared/leadAccess.js";
import { maskPhoneNumber, maskEmail } from "../shared/pii.js";
import { getConsultationRequestById } from "./db/crm.js";
import type { ConsultationRequest } from "./db/crmTypes.js";
import { decryptLeadField } from "./db/leadCrypto.js";
import { partnerLeadFields } from "./leadSourceMatch.js";

export type ActorLike = {
  role?: string | null; openId?: string | null; branchId?: string | null;
  actorRole?: string | null; actorOpenId?: string | null; actorBranchId?: string | null;
};

export type LeadLike = {
  branchId?: string | null; assigneeId?: string | null;
  assignedToUserId?: string | null; [key: string]: unknown;
};

export function leadAssigneeOf(lead: LeadLike | any): string | null {
  return lead?.assigneeId || lead?.assignedToUserId || null;
}

export function leadSourceChannel(source: unknown): string | null {
  if (typeof source === "string") return source;
  if (source && typeof source === "object") {
    const s = source as Record<string, unknown>;
    if (typeof s.channel === "string") return s.channel;
    if (s.cta === "form") return "home_form";
  }
  return null;
}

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
    leadAssigneeId: leadAssigneeOf(lead),
  }).allowed;
}

/**
 * Asserts that actor can access the lead.
 * Throws TRPCError FORBIDDEN if not allowed.
 */
export function assertLeadAccess(actor: ActorLike | undefined | null, lead: LeadLike): void {
  const actorOpenId = actor?.actorOpenId ?? actor?.openId ?? "", leadAssigneeId = leadAssigneeOf(lead);
  const check = canAccessLead({
    actorRole: actor?.actorRole ?? actor?.role ?? "", actorOpenId,
    actorBranchId: actor?.actorBranchId ?? actor?.branchId ?? null,
    leadBranchId: (lead as any)?.branchId ?? null, leadAssigneeId,
  });
  if (!check.allowed) throw new TRPCError({ code: "FORBIDDEN", message: check.reason });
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

export type BranchScopeOptions = {
  includeUnassigned?: boolean;
  scope?: string;
};

export type BranchScopeResult =
  | { kind: "all"; includeUnassigned?: boolean }
  | { kind: "only"; branchId: string }
  | { kind: "unassigned" };

export function resolveBranchScope(
  actor: ActorLike | undefined | null,
  options?: { includeUnassigned?: boolean }
): { kind: "all"; includeUnassigned?: boolean } | { kind: "only"; branchId: string };
export function resolveBranchScope(
  actor: ActorLike | undefined | null,
  options: BranchScopeOptions
): BranchScopeResult;
export function resolveBranchScope(
  actor: ActorLike | undefined | null,
  options?: BranchScopeOptions
): BranchScopeResult {
  const role = actor?.actorRole ?? actor?.role ?? "";
  const isPresident = role === "president" || role === "super_admin";

  if (options?.scope === "unassigned") {
    if (!isPresident) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "미배정 내역은 본사 관리자만 조회할 수 있습니다.",
      });
    }
    return { kind: "unassigned" };
  }

  if (isPresident) {
    return options?.includeUnassigned ? { kind: "all", includeUnassigned: true } : { kind: "all" };
  }

  const branchId = actor?.actorBranchId ?? actor?.branchId;
  if (!branchId || typeof branchId !== "string" || !branchId.trim()) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "소속 지점이 없습니다.",
    });
  }
  return { kind: "only", branchId: branchId.trim() };
}

/**
 * Maps document or object to a strict whitelist lead list item.
 * Keys outside the fixed whitelist never exist on the returned object.
 */
export function toLeadListItem(docOrObj: any): Record<string, any> {
  const data = typeof docOrObj?.data === "function" ? (docOrObj.data() ?? {}) : (docOrObj ?? {});
  const id = docOrObj?.id ?? data.id ?? "";

  const name = decryptLeadField(data.name ?? data.customerName ?? "", false);
  const rawPhone = data.phone ?? data.customerPhone ?? "";
  const decryptedPhone = decryptLeadField(rawPhone, false);
  const phone = decryptedPhone ? maskPhoneNumber(String(decryptedPhone)) : "";
  const rawEmail = data.email ? decryptLeadField(data.email, false) : "";
  const email = rawEmail ? maskEmail(String(rawEmail)) : "";

  const toIso = (val: any) => {
    if (!val) return undefined;
    if (typeof val.toDate === "function") return val.toDate().toISOString();
    if (val instanceof Date) return val.toISOString();
    return String(val);
  };

  let lockedBy: { openId?: string; expiresAt?: string } | undefined = undefined;
  if (data.lockedBy && typeof data.lockedBy === "object") {
    const rawExp = data.lockedBy.expiresAt ?? data.lockedBy.lockedAt;
    lockedBy = {
      openId: data.lockedBy.openId,
      ...(rawExp ? { expiresAt: toIso(rawExp) } : {}),
    };
  }

  let agent: { name?: string; version?: string } | undefined = undefined;
  if (data.agent && typeof data.agent === "object") {
    const agName = data.agent.name ? String(data.agent.name) : undefined;
    const agVer = data.agent.version ? String(data.agent.version) : undefined;
    if (agName || agVer) {
      agent = { ...(agName ? { name: agName } : {}), ...(agVer ? { version: agVer } : {}) };
    }
  }

  return {
    ...partnerLeadFields(data),
    id,
    name,
    phone,
    email,
    status: data.status,
    leadStage: data.leadStage,
    source: data.source,
    branchId: data.branchId,
    assigneeId: data.assigneeId,
    assignedToUserId: data.assignedToUserId,
    assigneeName: data.assigneeName,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
    slaDueAt: toIso(data.slaDueAt),
    callbackAt: toIso(data.callbackAt),
    preferredAt: toIso(data.preferredAt),
    preferredTime: data.preferredTime,
    preferredChannel: data.preferredChannel,
    product: data.product,
    region: data.region,
    quoteSnapshot: data.quoteSnapshot,
    deletionRequestedAt: toIso(data.deletionRequestedAt),
    reissueRequestedAt: toIso(data.reissueRequestedAt),
    cancelReason: data.cancelReason,
    cancelReasonDetail: data.cancelReasonDetail,
    referralCode: typeof data.referralCode === "string" && data.referralCode.trim() ? data.referralCode.trim() : null,
    agent,
    lockedBy,
  };
}
