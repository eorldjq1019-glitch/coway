// 테스트·QA 계정은 이메일 도메인이 `.local`(실제 메일을 받을 수 없는 예약 도메인)이다. 자동 배정 후보에서 제외한다.
export function isTestAccountEmail(email: unknown): boolean {
  return typeof email === "string" && /@[^@\s]+\.local$/i.test(email.trim());
}

export function isSystemUser(
  u: { id?: unknown; openId?: unknown; email?: unknown; systemAccount?: unknown; [key: string]: unknown } | null | undefined
): boolean {
  if (!u || typeof u !== "object") return false;
  if (u.systemAccount === true) return true;
  if (isTestAccountEmail(u.email)) return true;
  const rawId = typeof u.openId === "string" ? u.openId : typeof u.id === "string" ? u.id : "";
  if (rawId && /^qa-system-/i.test(rawId.trim())) {
    return true;
  }
  return false;
}
