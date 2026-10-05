import { TRPCError } from "@trpc/server";
import { ROLE_RANK, normalizeRole } from "./roles.js";
import type { User } from "../db.js";

export function assertMergeAllowed(
  caller: { openId?: string; role?: string; branchId?: string | null },
  keepUser: User | undefined,
  dropUser: User | undefined
): void {
  if (!keepUser) {
    throw new TRPCError({ code: "NOT_FOUND", message: "유지할 계정을 찾을 수 없습니다." });
  }
  const callerRole = normalizeRole(caller?.role);
  const callerRank = ROLE_RANK[callerRole] ?? 0;
  if (dropUser) {
    const dropRank = ROLE_RANK[normalizeRole(dropUser.role)] ?? 0;
    if (dropRank >= callerRank) {
      throw new TRPCError({ code: "FORBIDDEN", message: "자신과 동급이거나 상위 등급 사용자는 병합할 수 없습니다." });
    }
  }
  const keepRank = ROLE_RANK[normalizeRole(keepUser.role)] ?? 0;
  if (keepRank > callerRank) {
    throw new TRPCError({ code: "FORBIDDEN", message: "상위 등급 계정으로는 병합할 수 없습니다." });
  }
  if (keepRank === callerRank && keepUser.openId !== caller?.openId) {
    throw new TRPCError({ code: "FORBIDDEN", message: "동급 타인 계정으로는 병합할 수 없습니다." });
  }
  if (callerRole !== "super_admin" && callerRole !== "president" && !caller?.branchId) {
    throw new TRPCError({ code: "FORBIDDEN", message: "소속 지점이 없는 계정은 병합할 수 없습니다." });
  }
  const callerBranch = caller?.branchId;
  if (callerRole !== "super_admin" && callerBranch) {
    if (dropUser?.branchId && dropUser.branchId !== callerBranch) {
      throw new TRPCError({ code: "FORBIDDEN", message: "타 지점 사용자는 병합할 수 없습니다." });
    }
    if (keepUser.branchId && keepUser.branchId !== callerBranch) {
      throw new TRPCError({ code: "FORBIDDEN", message: "타 지점 계정으로는 병합할 수 없습니다." });
    }
  }
}
