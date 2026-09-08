import { describe, it, expect } from "vitest";
import {
  bedSizeFromModelCode,
  isPlaceholderName,
  variantDisplayLabel,
  variantGroupKind,
  VARIANT_KIND_LABELS,
} from "./variantLabel";

describe("변형 이름과 선택 제목", () => {
  it("1. 모델코드 앞자리로 침대 사이즈를 읽는다", () => {
    expect(bedSizeFromModelCode("CMQ-1234")).toBe("퀸");
    expect(bedSizeFromModelCode("CMK-1")).toBe("킹");
    expect(bedSizeFromModelCode("CMSS-9")).toBe("슈퍼싱글");
    expect(bedSizeFromModelCode("XYZ-1")).toBeNull();
    expect(bedSizeFromModelCode(null)).toBeNull();
  });

  it("2. 빈 값과 '기본'은 이름이 없는 것으로 본다", () => {
    expect(isPlaceholderName("")).toBe(true);
    expect(isPlaceholderName("  ")).toBe(true);
    expect(isPlaceholderName("기본")).toBe(true);
    expect(isPlaceholderName("스노우 화이트")).toBe(false);
  });

  it("3. 이름이 없으면 모델코드로 읽은 사이즈를 보여준다", () => {
    expect(variantDisplayLabel({ colorName: "기본", modelCode: "CMQ-1" })).toBe("퀸");
    expect(variantDisplayLabel({ colorName: "코튼 아이보리", modelCode: "CMQ-1" })).toBe("코튼 아이보리");
  });

  it("4. 고를 것이 하나뿐이면 제목을 띄우지 않는다", () => {
    expect(variantGroupKind([{ colorName: "화이트" }])).toBe("none");
    expect(variantGroupKind([])).toBe("none");
  });

  it("5. 이름이 전부 '기본'이면 고를 게 없다 (기본 기본 기본 문제)", () => {
    expect(variantGroupKind([{ colorName: "기본" }, { colorName: "기본" }, { colorName: "기본" }])).toBe("none");
  });

  it("6. 관리자가 지정한 구분을 모델코드 추측보다 우선한다", () => {
    const variants = [
      { colorName: "5.5L", variantKind: "capacity" },
      { colorName: "8L", variantKind: "capacity" },
    ];
    expect(variantGroupKind(variants)).toBe("capacity");
    expect(VARIANT_KIND_LABELS[variantGroupKind(variants) as "capacity"]).toBe("용량");
  });

  it("7. 사이즈로 지정하면 색상 이름이 있어도 사이즈로 본다", () => {
    // 관리자가 사이즈별로 등록했는데 이름 칸에 사이즈를 적은 경우다.
    expect(variantGroupKind([
      { colorName: "퀸", variantKind: "size" },
      { colorName: "킹", variantKind: "size" },
    ])).toBe("size");
  });

  it("8. 구분을 지정했어도 이름이 전부 같으면 고를 게 없다", () => {
    expect(variantGroupKind([
      { colorName: "기본", variantKind: "size" },
      { colorName: "기본", variantKind: "size" },
    ])).toBe("none");
  });

  it("9. 구분이 없는 예전 데이터는 모델코드로 짐작한다", () => {
    expect(variantGroupKind([
      { colorName: "기본", modelCode: "CMQ-1" },
      { colorName: "기본", modelCode: "CMK-1" },
    ])).toBe("size");
    expect(variantGroupKind([
      { colorName: "화이트" },
      { colorName: "블랙" },
    ])).toBe("color");
  });
});
