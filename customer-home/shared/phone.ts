/**
 * 전화번호 정규화 및 유효성 검사
 * ① 공백·하이픈·괄호 제거 (선두 `+`만 허용)
 * ② 한국 휴대폰: ^01[016789]\d{7,8}$
 *    한국 유선/지역번호: ^0(2\d{7,8}|[3-6]\d{8,9})$
 *    국제 번호: ^\+\d{8,15}$
 * 중 하나면 정리된 문자열, 아니면 null 반환.
 */
export function normalizePhone(input: string): string | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  // 선두 + 허용, 그 외 숫자, 공백, 하이픈, 괄호만 허용
  const allowedPattern = /^\+?[\d\s\-()]+$/;
  if (!allowedPattern.test(trimmed)) {
    return null;
  }

  // 선두 외에 +가 포함된 경우 무효 (중간 + 차단)
  if (trimmed.indexOf("+", 1) !== -1) {
    return null;
  }

  const hasLeadingPlus = trimmed.startsWith("+");
  const digitsOnly = trimmed.replace(/\D/g, "");

  const cleaned = hasLeadingPlus ? `+${digitsOnly}` : digitsOnly;

  // 1) 국제 번호: 선두 + 뒤 8~15자리 숫자
  if (hasLeadingPlus) {
    const intlRegex = /^\+\d{8,15}$/;
    return intlRegex.test(cleaned) ? cleaned : null;
  }

  // 2) 한국 휴대폰: 010, 011, 016, 017, 018, 019 + 7~8자리 (총 10~11자리)
  const krMobileRegex = /^01[016789]\d{7,8}$/;
  if (krMobileRegex.test(cleaned)) {
    return cleaned;
  }

  // 3) 한국 유선/지역번호: 02 (서울 9~10자리), 03x~06x (10~11자리)
  const krLandlineRegex = /^0(2\d{7,8}|[3-6]\d{8,9})$/;
  if (krLandlineRegex.test(cleaned)) {
    return cleaned;
  }

  return null;
}
