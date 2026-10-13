export const publicationText = {
  title: "진열 예약 게시 만들기",
  scene: "공간",
  scenePlaceholder: "공간을 선택하세요",
  order: "공개할 제품 순서",
  empty: "이 공간에 게시된 제품이 없습니다.",
  up: "위로",
  down: "아래로",
  publishAt: "공개 시각 (한국 시간)",
  submit: "예약",
  success: "진열 예약을 만들었습니다.",
  fail: "진열 예약 실패.",
  invalidTime: "공개 시각을 입력하세요.",
};

/** datetime-local 값(예: 2026-10-20T09:30)을 한국 시간(+09:00) ISO 로 해석한다. */
export function toKstIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(local)) return null;
  const d = new Date(`${local.length === 16 ? `${local}:00` : local}+09:00`);
  return isNaN(d.getTime()) ? null : d.toISOString();
}
