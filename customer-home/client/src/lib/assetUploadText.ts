export const UPLOAD_MAX_BYTES = 3_000_000;

export const ASSET_UPLOAD_TEXT = {
  typeLabel: "유형",
  typeProduct: "제품",
  typeScene: "옛 쇼룸",
  entityLabel: "대상 ID",
  entityPlaceholder: "예: 제품 ID 또는 옛 쇼룸 키",
  removeBg: "배경 제거(제품만)",
  tooLarge: "이미지는 3MB 이하만 올릴 수 있습니다.",
  partial: (msg: string) => `원본은 저장했지만 ${msg}`,
} as const;
