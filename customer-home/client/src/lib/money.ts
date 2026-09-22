/**
 * 숫자를 사람이 읽기 쉬운 한글 금액 단위(억, 만, 원)로 변환합니다.
 * - 유효하지 않은 값(NaN), 0 이하, 빈 값은 빈 문자열("")을 반환합니다.
 * - 예: 300000 -> "30만원", 12345 -> "1만 2345원", 150000000 -> "1억 5000만원"
 */
export function formatKoreanWon(value?: string | number | null): string {
  if (value == null || value === "") return "";

  const cleaned = typeof value === "string" ? value.replace(/,/g, "").trim() : value;
  const num = typeof cleaned === "number" ? Math.floor(cleaned) : parseInt(cleaned, 10);
  if (isNaN(num) || num <= 0) return "";

  const eok = Math.floor(num / 100_000_000);
  const man = Math.floor((num % 100_000_000) / 10_000);
  const rem = num % 10_000;

  const parts: string[] = [];
  if (eok > 0) {
    parts.push(`${eok}억`);
  }
  if (man > 0) {
    parts.push(`${man}만`);
  }
  if (rem > 0) {
    parts.push(`${rem}`);
  }

  if (parts.length === 0) return "";

  return `${parts.join(" ")}원`;
}
