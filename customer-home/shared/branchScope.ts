export type BranchScope = { kind: "all" } | { kind: "only"; ids: string[] };

export interface BranchScopeUser {
  role?: string | null;
  branchId?: string | null;
}

export interface BranchScopeNode {
  id: string;
  parentId?: string | null;
}

/**
 * 사용자의 권한과 지점 소속, 조직도 정보를 기반으로 접근 가능한 지점 ID 스코프를 계산하는 순수 함수.
 *
 * 규칙:
 * - president / super_admin -> { kind: "all" }
 * - branch_manager -> 자기 지점만 { kind: "only", ids: [branchId] } (하위 지점 포함 금지, 2026-09-21 사장님 확정)
 * - 그 외(manager, agent 등) -> 자기 지점만 { kind: "only", ids: [branchId] }
 * - 소속(branchId)이 없거나 user가 없으면 -> { kind: "only", ids: [] } (임의 폴백 없음)
 */
export function resolveBranchScope(
  user: BranchScopeUser | null | undefined,
  _branches?: BranchScopeNode[],
): BranchScope {
  if (!user) {
    return { kind: "only", ids: [] };
  }

  const role = user.role ?? "";
  if (role === "president" || role === "super_admin") {
    return { kind: "all" };
  }

  const userBranchId = user.branchId?.trim();
  if (!userBranchId) {
    return { kind: "only", ids: [] };
  }

  return { kind: "only", ids: [userBranchId] };
}
