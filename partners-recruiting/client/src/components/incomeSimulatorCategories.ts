export const CATEGORIES = [
  "정수기",
  "공기청정기",
  "비데",
  "연수기",
  "매트리스",
  "의류청정기",
  "전기레인지",
  "안마의자",
  "가습기",
  "제습기",
  "에어컨",
  "음식물처리기",
  "원바디",
  "안마베드",
  "침대프레임",
] as const;

export const DEFAULT_VISIBLE_COUNT = 5;

export type SimulatorCategory = (typeof CATEGORIES)[number];
