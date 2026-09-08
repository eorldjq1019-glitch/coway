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
 * - branch_manager -> 자기 지점 + 그 하위 대리점/지점 전부 (parentId 재귀 수집)
 * - 그 외(manager, agent 등) -> 자기 지점만 { kind: "only", ids: [branchId] }
 * - 소속(branchId)이 없거나 user가 없으면 -> { kind: "only", ids: [] } (임의 폴백 없음)
 * - 순환 참조 방지: Set 기반 방문 체크로 무한 루프 방지
 */
export function resolveBranchScope(
  user: BranchScopeUser | null | undefined,
  branches: BranchScopeNode[],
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

  if (role === "branch_manager") {
    const resultIds: string[] = [userBranchId];
    const visited = new Set<string>([userBranchId]);
    const queue: string[] = [userBranchId];

    const childrenMap = new Map<string, string[]>();
    for (const b of branches) {
      if (b.parentId) {
        const list = childrenMap.get(b.parentId) ?? [];
        list.push(b.id);
        childrenMap.set(b.parentId, list);
      }
    }

    while (queue.length > 0) {
      const current = queue.shift();
      if (!current) continue;
      const children = childrenMap.get(current) ?? [];
      for (const childId of children) {
        if (!visited.has(childId)) {
          visited.add(childId);
          resultIds.push(childId);
          queue.push(childId);
        }
      }
    }

    return { kind: "only", ids: resultIds };
  }

  return { kind: "only", ids: [userBranchId] };
}
