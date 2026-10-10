import { ROLE_RANK, normalizeRole } from "@shared/roles";

export function canEditUserName(
  callerRole?: string | null,
  callerId?: string | null,
  targetRole?: string | null,
  targetId?: string | null,
): boolean {
  if (callerId && targetId && callerId === targetId) {
    return true;
  }
  const normCaller = normalizeRole(callerRole);
  if (normCaller !== "manager" && normCaller !== "president" && normCaller !== "super_admin") {
    return false;
  }
  const callerRank = ROLE_RANK[normCaller] ?? 0;
  const targetRank = ROLE_RANK[normalizeRole(targetRole)] ?? 0;
  return targetRank < callerRank;
}

export function canSetUserBranch(
  callerRole?: string | null,
  targetRole?: string | null,
): boolean {
  const normCaller = normalizeRole(callerRole);
  if (normCaller !== "president" && normCaller !== "super_admin") {
    return false;
  }
  const callerRank = ROLE_RANK[normCaller] ?? 0;
  const targetRank = ROLE_RANK[normalizeRole(targetRole)] ?? 0;
  return targetRank < callerRank;
}
