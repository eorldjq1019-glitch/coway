export interface MaskingReasonOption {
  code: string;
  label: string;
}

export const MASKING_REASON_CODES = [
  "consultation_call",
  "installation_notice",
  "as_support",
  "happy_call",
] as const;

export function formatAuditLogMessage(reasonLabel: string): string {
  return `[개인정보보호법 WORM 감사기록] 조회 사유: "${reasonLabel}" 승인 완료`;
}
