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

  if (input.targetRole === "super_admin") {
    return {
      mode: "blocked",
      reason: "개발자 계정은 삭제할 수 없습니다.",
    };
  }

  if (input.actorRole !== "president" && input.actorRole !== "super_admin") {
    return {
      mode: "blocked",
      reason: "대표 또는 개발자만 계정을 삭제할 수 있습니다.",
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