import { ROLE_RANK, normalizeRole } from "@shared/roles";

export function canResetUserMfa(
  callerRole?: string | null,
  callerId?: string | null,
  targetRole?: string | null,
  targetId?: string | null,
): boolean {
  if (callerId && targetId && callerId === targetId) {
    return false;
  }
  const caller = normalizeRole(callerRole);
  const target = normalizeRole(targetRole);

  if (caller === "super_admin") {
    return target !== "super_admin";
  }
  if (caller === "president") {
    const targetRank = ROLE_RANK[target] ?? 0;
    const maxRank = ROLE_RANK.manager ?? 2;
    return targetRank <= maxRank;
  }
  return false;
}

export function canChangeUserRole(
  callerRole?: string | null,
  callerId?: string | null,
  callerBranchId?: string | null,
  targetRole?: string | null,
  targetId?: string | null,
  targetBranchId?: string | null,
): boolean {
  const caller = normalizeRole(callerRole);
  if (caller !== "president" && caller !== "super_admin") {
    return false;
  }
  const target = normalizeRole(targetRole);
  if (target === "super_admin") {
    return false;
  }
  if (callerId && targetId && callerId === targetId) {
    return false;
  }
  const callerRank = ROLE_RANK[caller] ?? 0;
  const targetRank = ROLE_RANK[target] ?? 0;
  if (targetRank >= callerRank) {
    return false;
  }
  if (
    caller !== "super_admin" &&
    callerBranchId &&
    targetBranchId &&
    callerBranchId !== targetBranchId
  ) {
    return false;
  }
  return true;
}

export function canBulkUpdate(role?: string | null): boolean {
  return (ROLE_RANK[normalizeRole(role)] ?? 0) >= (ROLE_RANK.manager ?? 2);
}

export function canIssueCalendarToken(role?: string | null): boolean {
  return (ROLE_RANK[normalizeRole(role)] ?? 0) >= (ROLE_RANK.manager ?? 2);
}

export function canSeeComplianceFlags(role?: string | null): boolean {
  return (ROLE_RANK[normalizeRole(role)] ?? 0) >= (ROLE_RANK.manager ?? 2);
}

export function canForceUnlock(role?: string | null): boolean {
  return (ROLE_RANK[normalizeRole(role)] ?? 0) >= (ROLE_RANK.manager ?? 2);
}

export function canOpenDeveloperConsole(role?: string | null): boolean {
  return normalizeRole(role) === "super_admin";
}

export function canPickLeadBranch(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "president" || r === "super_admin";
}

export function canPickReferralPartner(role?: string | null): boolean {
  const r = normalizeRole(role);
  return (
    r === "manager" ||
    r === "branch_manager" ||
    r === "president" ||
    r === "super_admin"
  );
}

export function canForceLogout(
  viewerRole?: string | null,
  targetRole?: string | null,
): boolean {
  const viewer = normalizeRole(viewerRole);
  if (viewer !== "president" && viewer !== "super_admin") {
    return false;
  }
  const target = normalizeRole(targetRole);
  const viewerRank = ROLE_RANK[viewer] ?? 0;
  const targetRank = ROLE_RANK[target] ?? 0;
  return targetRank <= viewerRank;
}

