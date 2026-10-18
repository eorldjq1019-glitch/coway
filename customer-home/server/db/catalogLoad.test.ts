import { describe, it, expect } from "vitest";
import { mapDocToCatalogProduct } from "./catalogLoad.js";

describe("catalogLoad - mapDocToCatalogProduct", () => {
  const plansByProduct = new Map<string, Record<string, number>>();
  const positionsByProduct = new Map<string, any>();

  it("i18n이 객체인 경우 정상 통과", () => {
    const raw = {
      name: "아이콘 정수기",
      category: "정수기",
      i18n: {
        en: { name: "Icon Purifier", spec1: "Slim" },
        ja: { name: "アイコン浄水器" },
      },
    };

    const res = mapDocToCatalogProduct("p1", raw, plansByProduct, positionsByProduct);
    expect(res.i18n).toEqual({
      en: { name: "Icon Purifier", spec1: "Slim" },
      ja: { name: "アイコン浄水器" },
    });
  });

  it("i18n이 문자열인 경우 버림 (객체가 아니므로 필드 미포함)", () => {
    const raw = {
      name: "아이콘 정수기",
      category: "정수기",
      i18n: '{"en":{"name":"Invalid string"}}',
    };

    const res = mapDocToCatalogProduct("p2", raw, plansByProduct, positionsByProduct);
    expect(res.i18n).toBeUndefined();
  });

  it("i18n이 null 또는 숫자인 경우 버림", () => {
    const rawNull = { name: "아이콘 정수기", i18n: null };
    const rawNum = { name: "아이콘 정수기", i18n: 12345 };

    const resNull = mapDocToCatalogProduct("p3", rawNull, plansByProduct, positionsByProduct);
    const resNum = mapDocToCatalogProduct("p4", rawNum, plansByProduct, positionsByProduct);

    expect(resNull.i18n).toBeUndefined();
    expect(resNum.i18n).toBeUndefined();
  });

  it("dimensions가 객체면 통과하고 null이면 버림", () => {
    const rawWithDim = {
      name: "아이콘 정수기",
      dimensions: { widthMm: 180, heightMm: 385, depthMm: 340 },
    };
    const rawNullDim = {
      name: "아이콘 정수기",
      dimensions: null,
    };

    const resWith = mapDocToCatalogProduct("p5", rawWithDim, plansByProduct, positionsByProduct);
    const resNull = mapDocToCatalogProduct("p6", rawNullDim, plansByProduct, positionsByProduct);

    expect(resWith.dimensions).toEqual({ widthMm: 180, heightMm: 385, depthMm: 340 });
    expect(resNull.dimensions).toBeUndefined();
  });
});
