import { ROLE_RANK, normalizeRole as sanitizeRole } from "./roles.js";

export type PurgeMode = "hard_delete" | "anonymize" | "blocked";

export type PurgeDecisionInput = {
  targetRole: string;
  actorRole: string;
  isSelf: boolean;
  hasActivity: boolean;
};

export interface PurgeDecision {
  mode: PurgeMode;
  reason: string;
}

export function decidePurgeMode(input: PurgeDecisionInput): PurgeDecision {
  if (input.isSelf) {
    return {
      mode: "blocked",
      reason: "자기 자신의 계정은 삭제할 수 없습니다.",
    };
  }

  const targetRole = sanitizeRole(input.targetRole);
  const actorRole = sanitizeRole(input.actorRole);

  if (targetRole === "super_admin") {
    return {
      mode: "blocked",
      reason: "개발자 계정은 삭제할 수 없습니다.",
    };
  }

  if (actorRole !== "president" && actorRole !== "super_admin") {
    return {
      mode: "blocked",
      reason: "대표 또는 개발자만 계정을 삭제할 수 있습니다.",
    };
  }

  const targetRank = ROLE_RANK[targetRole] ?? 0;
  const actorRank = ROLE_RANK[actorRole] ?? 0;
  if (targetRank >= actorRank) {
    return {
      mode: "blocked",
      reason: "자신과 동급이거나 상위 등급 사용자는 삭제할 수 없습니다.",
    };
  }

  if (input.hasActivity) {
    return {
      mode: "anonymize",
      reason: "상담 및 활동 이력이 있어 계정을 완전히 삭제하지 않고 개인정보를 익명화한 뒤 퇴사 처리합니다.",
    };
  }

  return {
    mode: "hard_delete",
    reason: "활동 이력이 없어 계정이 완전히 삭제됩니다.",
  };
}