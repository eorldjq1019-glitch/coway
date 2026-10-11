const CATEGORY_MAP: Record<string, string> = {
  "water-purifier": "정수기",
  purifier: "정수기",
  "air-purifier": "공기청정기",
  air: "공기청정기",
  bidet: "비데",
  mattress: "매트리스",
  "massage-chair": "안마의자",
  massage: "안마의자",
  softener: "연수기",
  onebody: "원바디 매트리스",
  style: "의류청정기",
  "food-waste": "음식물처리기",
  induction: "인덕션",
  humidifier: "가습기",
  dehumidifier: "제습기",
  aircon: "에어컨",
  "bed-frame": "침대프레임",
  "massage-bed": "안마베드",
  "purifier-stand": "정수기 받침대",
};

export function categoryLabel(code: string): string {
  if (!code) return "";
  return CATEGORY_MAP[code] || code;
}
