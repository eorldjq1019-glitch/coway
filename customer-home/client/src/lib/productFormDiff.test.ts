import { describe, it, expect } from "vitest";
import { diffProductForm } from "./productFormDiff";

describe("productFormDiff", () => {
  const baseForm = {
    name: "아이콘 정수기 2",
    model: "CHP-7211N",
    category: "정수기",
    image: "https://example.com/icon.png",
    priceTable: { terms: [36, 60], cells: { "general:36:visit": { monthlyFee: 31900 } } },
    plan3: 31900,
    plan5: 28900,
    plan7: "",
    plan9: "",
    visible: true,
    dimensions: { widthMm: 180, heightMm: 385, depthMm: 340 },
    spec1: "18cm 슬림",
    spec2: "100도 온수",
    specsTable: [],
    description: "코웨이 베스트셀러",
    tags: "원룸, 투룸",
    i18n: { en: { name: "Icon Purifier" } },
    variants: [{ id: "v1", colorName: "화이트" }],
    detailImages: ["https://example.com/d1.png"],
    promotions: [{ id: "promo1", label: "반값할인" }],
    sortOrder: 1,
    positions: {
      desktop: { left: 10, top: 20 },
      tablet: { left: 10, top: 20 },
      mobile: { left: 10, top: 20 },
    },
    sceneId: "living",
    powerConsumption: "50W",
    powerValue: 50,
    powerUnit: "W",
    installationConditions: "수도 연결 필요",
    monthlyFee: 31900,
    sizeScale: 1.0,
  };

  it("무변경 0", () => {
    const diffs = diffProductForm(baseForm, { ...baseForm });
    expect(diffs).toEqual([]);
  });

  it("가격표 칸 하나 → '가격표'", () => {
    const updated = {
      ...baseForm,
      priceTable: {
        ...baseForm.priceTable,
        cells: {
          ...baseForm.priceTable.cells,
          "general:60:visit": { monthlyFee: 28900 },
        },
      },
    };
    const diffs = diffProductForm(baseForm, updated);
    expect(diffs).toEqual(["가격표"]);
  });

  it("공개 여부 토글", () => {
    const updated = {
      ...baseForm,
      visible: false,
    };
    const diffs = diffProductForm(baseForm, updated);
    expect(diffs).toEqual(["공개 여부"]);
  });

  it("다중 항목 변경 감지 (제품명, 크기, 프로모션)", () => {
    const updated = {
      ...baseForm,
      name: "아이콘 정수기 3",
      dimensions: { widthMm: 170, heightMm: 380, depthMm: 330 },
      promotions: [],
    };
    const diffs = diffProductForm(baseForm, updated);
    expect(diffs).toContain("제품명");
    expect(diffs).toContain("크기");
    expect(diffs).toContain("프로모션");
    expect(diffs.length).toBe(3);
  });

  it("sortOrder 만 바꿈 → 1건('정렬 순서')", () => {
    const updated = {
      ...baseForm,
      sortOrder: 2,
    };
    const diffs = diffProductForm(baseForm, updated);
    expect(diffs).toEqual(["정렬 순서"]);
  });

  it("배치 좌표만 → 1건", () => {
    const updated = {
      ...baseForm,
      positions: {
        ...baseForm.positions,
        desktop: { left: 25, top: 30 },
      },
    };
    const diffs = diffProductForm(baseForm, updated);
    expect(diffs).toEqual(["배치 위치"]);
  });

  it("표에 없는 새 키 → '기타 설정'", () => {
    const updated = {
      ...baseForm,
      unmappedKeyXYZ: "new-value",
    };
    const diffs = diffProductForm(baseForm, updated);
    expect(diffs).toHaveLength(1);
    expect(diffs[0]).toContain("기타 설정");
    expect(diffs[0]).toBe("기타 설정(unmappedKeyXYZ)");
  });

  it("완전 동일 → 0건", () => {
    const payload = {
      id: "prod-1",
      name: "테스트",
      sortOrder: 1,
      positions: { desktop: { left: 10, top: 20 } },
    };
    const diffs = diffProductForm(payload, { ...payload });
    expect(diffs).toEqual([]);
  });

  it("추가 표 항목 변경 감지 (장면, 전력, 설치 조건, 기본 월 요금, 크기 배율)", () => {
    expect(diffProductForm(baseForm, { ...baseForm, sceneId: "kitchen" })).toEqual(["장면"]);
    expect(diffProductForm(baseForm, { ...baseForm, powerConsumption: "100W" })).toEqual(["전력"]);
    expect(diffProductForm(baseForm, { ...baseForm, installationConditions: "자가설치" })).toEqual(["설치 조건"]);
    expect(diffProductForm(baseForm, { ...baseForm, monthlyFee: 25000 })).toEqual(["기본 월 요금"]);
    expect(diffProductForm(baseForm, { ...baseForm, sizeScale: 1.2 })).toEqual(["크기 배율"]);
  });
});
