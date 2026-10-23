/**
 * displayModel - 모델 코드 표시용 유틸
 * 문자열 앞뒤 공백 제거 후 `_` 앞부분만 취함 (언더스코어가 없으면 원본 그대로, 빈 값이면 "")
 */
export function displayModel(raw?: string | null): string {
  if (raw === null || raw === undefined) return "";
  const trimmed = String(raw).trim();
  if (!trimmed) return "";
  const idx = trimmed.indexOf("_");
  if (idx === -1) return trimmed;
  return trimmed.slice(0, idx);
}
