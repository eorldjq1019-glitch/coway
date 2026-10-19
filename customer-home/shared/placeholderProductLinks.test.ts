import { describe, it, expect } from "vitest";
import {
  PLACEHOLDER_PRODUCT_LINKS,
  getLinkedProduct,
  PLACEHOLDER_LINK_TEXT,
} from "./placeholderProductLinks";

describe("placeholderProductLinks", () => {
  it("7쌍의 대표 상품 매핑이 정확히 등록되어 있다", () => {
    const keys = Object.keys(PLACEHOLDER_PRODUCT_LINKS);
    expect(keys).toHaveLength(7);
    expect(keys.sort()).toEqual([
      "bidet",
      "dehumidifier",
      "massage-chair",
      "mattress",
      "style-care",
      "water-purifier",
      "water-softener",
    ]);

    expect(PLACEHOLDER_PRODUCT_LINKS["water-purifier"]).toEqual({
      productId: "mf-p-b1f7b702",
      name: "아이콘 정수기 2",
    });
    expect(PLACEHOLDER_PRODUCT_LINKS["bidet"]).toEqual({
      productId: "mf-p-3f5d9303",
      name: "스타일 비데 플러스",
    });
    expect(PLACEHOLDER_PRODUCT_LINKS["dehumidifier"]).toEqual({
      productId: "mf-p-030175d9",
      name: "노블 제습기",
    });
    expect(PLACEHOLDER_PRODUCT_LINKS["massage-chair"]).toEqual({
      productId: "mf-p-a4ebf1f6",
      name: "BEREX 안마의자 마인",
    });
    expect(PLACEHOLDER_PRODUCT_LINKS["mattress"]).toEqual({
      productId: "mf-p-88b90f9c",
      name: "BEREX 스마트 매트리스 S6+",
    });
    expect(PLACEHOLDER_PRODUCT_LINKS["style-care"]).toEqual({
      productId: "mf-p-e2f10fa3",
      name: "사계절 의류청정기 더블케어 FAD-01S",
    });
    expect(PLACEHOLDER_PRODUCT_LINKS["water-softener"]).toEqual({
      productId: "mf-p-9d60fb76",
      name: "스킨플러스 연수기 일반형",
    });
  });

  it("getLinkedProduct는 등록된 id에 대해 올바른 연결 정보를 반환한다", () => {
    const wp = getLinkedProduct("water-purifier");
    expect(wp).not.toBeNull();
    expect(wp?.productId).toBe("mf-p-b1f7b702");
    expect(wp?.name).toBe("아이콘 정수기 2");
  });

  it("모르는 id 또는 빈 값에 대해 getLinkedProduct는 null을 반환한다", () => {
    expect(getLinkedProduct("unknown-id")).toBeNull();
    expect(getLinkedProduct("")).toBeNull();
    expect(getLinkedProduct(null)).toBeNull();
    expect(getLinkedProduct(undefined)).toBeNull();
  });

  it("연결 대상 실제 상품(productId)에 값 중복이 없다", () => {
    const values = Object.values(PLACEHOLDER_PRODUCT_LINKS).map((v) => v.productId);
    const uniqueValues = new Set(values);
    expect(uniqueValues.size).toBe(values.length);
  });

  it("PLACEHOLDER_LINK_TEXT 문구가 올바르게 포맷된다", () => {
    expect(PLACEHOLDER_LINK_TEXT.viewReal).toBe("실제 상품 보기");
    expect(PLACEHOLDER_LINK_TEXT.adminBadge("테스트")).toBe("쇼룸 대표 자리 → 연결: 테스트");
  });
});
