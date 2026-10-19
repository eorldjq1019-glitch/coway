export const ROLE_LABELS: Record<string, string> = {
  agent: "상담원",
  manager: "팀장",
  branch_manager: "지점장",
  president: "대표",
  super_admin: "개발자",
  developer: "개발자",
  pending: "승인 대기",
  rejected: "거절",
  resigned: "퇴사",
  revoked: "권한 회수",
};

export function getRoleLabel(role?: string | null): string {
  if (!role) return "기타";
  return ROLE_LABELS[role] ?? "기타";
}
