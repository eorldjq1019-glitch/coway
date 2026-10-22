/**
 * 한국 전화번호 정규화 공용 함수 (M52/A2)
 * +82, 0082, 82 접두사를 0으로 치환하고 숫자만 추출
 * e.g. +821012345678, +82 10 1234 5678, 010-1234-5678 -> 01012345678
 */
export function normalizePhoneKr(phone?: string | null): string {
  if (!phone || typeof phone !== "string") return "";
  let s = phone.trim();
  if (s.startsWith("+82")) {
    s = s.slice(3).trim();
    if (!s.startsWith("0")) s = "0" + s;
  } else if (s.startsWith("0082")) {
    s = s.slice(4).trim();
    if (!s.startsWith("0")) s = "0" + s;
  } else if (s.startsWith("82") && s.length >= 11 && !s.startsWith("820")) {
    s = "0" + s.slice(2).trim();
  }
  const digits = s.replace(/[^0-9]/g, "");
  if (digits.startsWith("0010")) return digits.slice(1);
  return digits;
}
