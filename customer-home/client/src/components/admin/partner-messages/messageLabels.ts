export const MESSAGE_JOB_STATUS_LABELS: Record<string, string> = {
  draft: "대기",
  scheduled: "예약",
  ready: "대기",
  sending: "발송 중",
  sent: "보냄",
  failed: "실패",
  cancelled: "취소됨",
};

export const MESSAGE_TEMPLATE_KEY_LABELS: Record<string, string> = {
  thank_you: "접수 감사 안내",
  reminder: "상담 전 알림",
  no_response: "부재중 후속 안내",
};

export function formatMessageStatus(status?: string | null): string {
  if (!status) return "";
  const key = status.toLowerCase();
  return MESSAGE_JOB_STATUS_LABELS[key] ?? status;
}

export function formatTemplateKey(templateKey?: string | null, fallbackName?: string | null): string {
  if (!templateKey) return fallbackName ?? "";
  return MESSAGE_TEMPLATE_KEY_LABELS[templateKey] ?? fallbackName ?? templateKey;
}

export function formatMessageError(error?: string | null): string {
  if (!error) return "";
  return error.replace(/자동 발송 중단\(2026-10-11 결정\)/g, "자동 발송 중단됨(10-11 결정)");
}

export function isSmsSendActive(
  flags?: { key: string; isEnabled: boolean }[] | null,
  isLoading?: boolean
): boolean {
  if (isLoading) return false;
  if (!flags) return true;
  const smsFlag = flags.find((f) => f.key === "sms_send");
  return smsFlag !== undefined ? smsFlag.isEnabled : true;
}
