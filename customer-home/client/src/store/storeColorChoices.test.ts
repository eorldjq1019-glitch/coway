import { describe, it, expect } from "vitest";
import { colorChoices } from "./storePageLogic";

describe("colorChoices", () => {
  it("중복 이름 합침·순서 유지", () => {
    const variants = [
      { id: "v1", colorName: "화이트" },
      { id: "v2", colorName: "블루" },
      { id: "v3", colorName: "화이트" },
      { id: "v4", colorName: "핑크" },
      { id: "v5", colorName: "블루" },
    ];
    const res = colorChoices(variants);
    expect(res).toEqual([
      { colorName: "화이트", variantId: "v1" },
      { colorName: "블루", variantId: "v2" },
      { colorName: "핑크", variantId: "v4" },
    ]);
  });

  it("'기본' 1개 → []", () => {
    const variants = [{ id: "v1", colorName: "기본" }];
    expect(colorChoices(variants)).toEqual([]);
  });

  it("'기본' 3개 → []", () => {
    const variants = [
      { id: "v1", colorName: "기본" },
      { id: "v2", colorName: "기본" },
      { id: "v3", colorName: " 기본 " },
    ];
    expect(colorChoices(variants)).toEqual([]);
  });

  it("'기본'+'그레이' → 2개 유지", () => {
    const variants = [
      { id: "v1", colorName: "기본" },
      { id: "v2", colorName: "그레이" },
    ];
    expect(colorChoices(variants)).toEqual([
      { colorName: "기본", variantId: "v1" },
      { colorName: "그레이", variantId: "v2" },
    ]);
  });

  it("colorName 없는 variant 무시", () => {
    const variants = [
      { id: "v1", colorName: " " },
      { id: "v2", colorName: undefined },
      { id: "v3", colorName: "화이트" },
      { id: "v4" },
    ];
    expect(colorChoices(variants)).toEqual([
      { colorName: "화이트", variantId: "v3" },
    ]);
  });

  it("빈 배열 → []", () => {
    expect(colorChoices([])).toEqual([]);
    expect(colorChoices(null as any)).toEqual([]);
    expect(colorChoices(undefined as any)).toEqual([]);
  });
});
