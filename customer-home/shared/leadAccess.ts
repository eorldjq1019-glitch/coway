/** 지점 격리 접근 판정 모듈 — 순수 함수, firebase/React import 없음 */

export type LeadAccessInput = {
  actorRole: string;
  actorOpenId: string;
  actorBranchId?: string | null;
  leadBranchId?: string | null;
  leadAssigneeId?: string | null;
};

export type LeadAccessResult = { allowed: boolean; reason: string };

/**
 * 리드 접근 가능 여부를 판정한다.
 *
 * 판정 순서:
 * 1. president / super_admin → 허용 (전 지점)
 * 2. actorBranchId 없음 → 거부
 * 3. leadBranchId 없음 → 거부 (핵심: 지금 뚫린 지점)
 * 4. leadBranchId !== actorBranchId → 거부
 * 5. manager / branch_manager → 허용 (같은 지점 전건)
 * 6. 그 외(agent) → 미배정 건 허용, 본인 배정 건 허용, 타인 배정 건 거부
 */
export function canAccessLead(input: LeadAccessInput): LeadAccessResult {
  const { actorRole, actorOpenId, actorBranchId, leadBranchId, leadAssigneeId } = input;

  // 1. 전사 최고 권한 — 지점 제한 없이 허용
  if (actorRole === "president" || actorRole === "super_admin") {
    return { allowed: true, reason: "최고 권한 계정입니다." };
  }

  // 2. 계정에 지점이 없으면 거부
  if (!actorBranchId) {
    return {
      allowed: false,
      reason: "소속 지점이 지정되지 않은 계정입니다.",
    };
  }

  // 3. 리드에 지점이 없으면 거부 (← 핵심: 지금 뚫린 지점)
  if (!leadBranchId) {
    return {
      allowed: false,
      reason: "이 상담 건에 지점이 지정되어 있지 않습니다. 관리자에게 문의하세요.",
    };
  }

  // 4. 다른 지점 리드 → 거부
  if (leadBranchId !== actorBranchId) {
    return { allowed: false, reason: "다른 지점의 상담 건입니다." };
  }

  // 5. manager / branch_manager → 같은 지점 전건 허용
  if (actorRole === "manager" || actorRole === "branch_manager") {
    return { allowed: true, reason: "지점 관리자 권한입니다." };
  }

  // 6. 그 외(agent): 같은 지점의 미배정 건 또는 본인 배정 건 허용
  if (!leadAssigneeId || leadAssigneeId.trim() === "") {
    return { allowed: true, reason: "같은 지점의 미배정 상담입니다." };
  }

  if (leadAssigneeId === actorOpenId) {
    return { allowed: true, reason: "본인에게 배정된 상담입니다." };
  }

  return {
    allowed: false,
    reason: "다른 상담원에게 배정된 상담입니다.",
  };
}
