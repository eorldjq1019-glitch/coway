// 테스트·QA 계정은 이메일 도메인이 `.local`(실제 메일을 받을 수 없는 예약 도메인)이다. 자동 배정 후보에서 제외한다.
export function isTestAccountEmail(email: unknown): boolean {
  return typeof email === "string" && /@[^@\s]+\.local$/i.test(email.trim());
}
