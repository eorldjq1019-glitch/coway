/**
 * 변형(variant) 이름 정리.
 *
 * 매트리스·침대프레임은 색상이 아니라 **침대 사이즈**로 갈린다.
 * 그런데 카탈로그에는 색상 이름이 비어 있어 전부 "기본"으로 채워졌고,
 * 화면에는 "기본 기본 기본"처럼 고를 수 없는 칩이 나왔다.
 * 모델코드 앞자리로 사이즈를 읽어 사람이 아는 말로 바꾼다.
 */
const BED_SIZE_BY_PREFIX: Record<string, string> = {
  CMS: "싱글",
  CMSS: "슈퍼싱글",
  CMQ: "퀸",
  CMK: "킹",
  CMLK: "라지킹",
  CMGK: "그랜드킹",
};

/** 모델코드에서 침대 사이즈를 읽는다. 해당 없으면 null. */
export function bedSizeFromModelCode(modelCode?: string | null): string | null {
  if (!modelCode) return null;
  const match = /^([A-Z]{2,4})-/.exec(modelCode.trim().toUpperCase());
  if (!match) return null;
  return BED_SIZE_BY_PREFIX[match[1]] ?? null;
}

/** 값이 없거나 "기본"이면 이름이 없는 것으로 본다. */
export function isPlaceholderName(name?: string | null): boolean {
  const trimmed = (name ?? "").trim();
  return trimmed === "" || trimmed === "기본";
}

/**
 * 화면에 보여줄 변형 이름.
 * 우선순위: 색상 이름 → 모델코드로 읽은 침대 사이즈 → 모델코드 → 빈 문자열.
 */
export function variantDisplayLabel(variant: { colorName?: string | null; modelCode?: string | null }): string {
  if (!isPlaceholderName(variant.colorName)) return (variant.colorName ?? "").trim();
  const size = bedSizeFromModelCode(variant.modelCode);
  if (size) return size;
  return (variant.modelCode ?? "").trim();
}

/** 선택지 제목. 사이즈로 갈리는 제품이면 "색상 선택"이 아니라 "사이즈 선택"이다. */
export function variantGroupKind(
  variants: Array<{ colorName?: string | null; modelCode?: string | null }>,
): "color" | "size" | "none" {
  const usable = variants ?? [];
  if (usable.length < 2) return "none";
  const namedColors = usable.map((v) => v.colorName).filter((n) => !isPlaceholderName(n));
  if (new Set(namedColors.map((n) => (n ?? "").trim())).size >= 2) return "color";
  const sizes = usable.map((v) => bedSizeFromModelCode(v.modelCode)).filter(Boolean);
  if (new Set(sizes).size >= 2) return "size";
  return "none";
}
