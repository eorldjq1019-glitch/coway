import { normalizeRole, ROLE_RANK } from "../../shared/roles.js";

export interface CanChangeAssigneeParams {
  actorRole?: string | null;
  actorId?: string | null;
  currentAssigneeId?: string | null;
  nextAssigneeId?: string | null;
}

/**
 * AS2: 상담 담당자 지정·변경·해제 권한 검증 순수 함수.
 * - ROLE_RANK manager 이상(manager, branch_manager, president, super_admin): true.
 * - 상담원(agent) 및 manager 미만: 값을 바꾸지 않는 경우(현재 담당자와 대상 담당자가 동일한 값)만 true.
 *   남에게 지정, 자기 건 해제(null), 남의 건 가져오기 등은 모두 false.
 */
export function canChangeAssignee({
  actorRole,
  currentAssigneeId,
  nextAssigneeId,
}: CanChangeAssigneeParams): boolean {
  const role = normalizeRole(actorRole);
  const rank = ROLE_RANK[role] ?? 0;
  const managerRank = ROLE_RANK.manager ?? 2;

  if (rank >= managerRank) {
    return true;
  }

  const cur = currentAssigneeId ? String(currentAssigneeId).trim() : null;
  const next = nextAssigneeId ? String(nextAssigneeId).trim() : null;

  return (cur || null) === (next || null);
}
