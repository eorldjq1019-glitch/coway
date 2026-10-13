import { describe, it, expect } from "vitest";
import { promotionsFor, relatedFor } from "./growthMatch";

describe("promotionsFor", () => {
  it("빈 productIds → 전 제품 대상", () => {
    expect(promotionsFor("a", [{ productIds: [] }])).toHaveLength(1);
  });
  it("다른 제품 전용 → 제외", () => {
    expect(promotionsFor("a", [{ productIds: ["b"] }])).toHaveLength(0);
    expect(promotionsFor("a", [{ productIds: ["a", "b"] }])).toHaveLength(1);
  });
});

describe("relatedFor", () => {
  const combos = [{ productIds: ["a", "b", "c"] }, { productIds: ["a", "c", "d"] }, { productIds: ["x", "y"] }];
  it("중복 제거·자기 자신 제외", () => {
    expect(relatedFor("a", combos)).toEqual(["b", "c", "d"]);
  });
  it("max 자르기", () => {
    expect(relatedFor("a", combos, 2)).toEqual(["b", "c"]);
  });
});
