export interface LinkedProduct {
  productId: string;
  name: string;
}

export const PLACEHOLDER_PRODUCT_LINKS: Record<string, LinkedProduct> = {
  "water-purifier": { productId: "mf-p-b1f7b702", name: "아이콘 정수기 2" },
  bidet: { productId: "mf-p-3f5d9303", name: "스타일 비데 플러스" },
  dehumidifier: { productId: "mf-p-030175d9", name: "노블 제습기" },
  "massage-chair": { productId: "mf-p-a4ebf1f6", name: "BEREX 안마의자 마인" },
  mattress: { productId: "mf-p-88b90f9c", name: "BEREX 스마트 매트리스 S6+" },
  "style-care": { productId: "mf-p-e2f10fa3", name: "사계절 의류청정기 더블케어 FAD-01S" },
  "water-softener": { productId: "mf-p-9d60fb76", name: "스킨플러스 연수기 일반형" },
};

export function getLinkedProduct(id: string | null | undefined): LinkedProduct | null {
  if (!id) return null;
  return PLACEHOLDER_PRODUCT_LINKS[id] ?? null;
}

export const PLACEHOLDER_LINK_TEXT = {
  viewReal: "실제 상품 보기",
  adminBadge: (name: string) => `쇼룸 대표 자리 → 연결: ${name}`,
} as const;
