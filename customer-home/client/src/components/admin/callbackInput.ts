/** datetime-local 값("2026-10-14T15:30")을 KST(+09:00)로 해석해 ISO(UTC) 문자열로. 빈 값·형식 오류는 null. */
export function toCallbackIso(localValue: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(localValue)) return null;
  const ms = Date.parse(`${localValue}:00+09:00`);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

export function isFutureCallback(iso: string, nowMs: number): boolean {
  return Date.parse(iso) > nowMs;
}

export const CALLBACK_TEXT = {
  label: "재통화 예약",
  button: "예약",
  past: "지금보다 뒤의 시각을 고르세요.",
  done: "재통화를 예약했습니다.",
  notePlaceholder: "메모 (선택)",
} as const;
