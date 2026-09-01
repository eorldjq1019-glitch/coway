import { describe, it, expect } from "vitest";
import { resolveProductText, type ProductLikeForI18n } from "./resolveProductText";

describe("resolveProductText", () => {
  const sampleProduct: ProductLikeForI18n = {
    name: "아이콘 정수기 2",
    specs: ["슬림 스탠드형", "100% 직수"],
    i18n: {
      vi: {
        name: "Máy lọc nước Icon 2",
        spec1: "Kiểu dáng thon gọn",
        spec2: "Lọc trực tiếp 100%",
      },
      en: {
        name: "Icon Water Purifier 2",
        spec1: "",
        spec2: "   ",
      },
    },
  };

  it("returns override value when override exists for given lang", () => {
    expect(resolveProductText(sampleProduct, "vi", "name")).toBe("Máy lọc nước Icon 2");
    expect(resolveProductText(sampleProduct, "vi", "spec1")).toBe("Kiểu dáng thon gọn");
    expect(resolveProductText(sampleProduct, "vi", "spec2")).toBe("Lọc trực tiếp 100%");
  });

  it("returns Korean original when override is missing for given lang", () => {
    expect(resolveProductText(sampleProduct, "th", "name")).toBe("아이콘 정수기 2");
    expect(resolveProductText(sampleProduct, "th", "spec1")).toBe("슬림 스탠드형");
    expect(resolveProductText(sampleProduct, "th", "spec2")).toBe("100% 직수");
  });

  it("returns Korean original when override value is an empty string or whitespace", () => {
    expect(resolveProductText(sampleProduct, "en", "spec1")).toBe("슬림 스탠드형");
    expect(resolveProductText(sampleProduct, "en", "spec2")).toBe("100% 직수");
  });

  it("returns Korean original when lang is 'ko', ignoring any overrides", () => {
    expect(resolveProductText(sampleProduct, "ko", "name")).toBe("아이콘 정수기 2");
    expect(resolveProductText(sampleProduct, "ko", "spec1")).toBe("슬림 스탠드형");
  });

  it("returns Korean original without throwing when i18n field is missing (legacy product)", () => {
    const legacyProduct: ProductLikeForI18n = {
      name: "노블 공기청정기",
      specs: ["360° 순환 관리", "거실용 케어"],
    };
    expect(resolveProductText(legacyProduct, "vi", "name")).toBe("노블 공기청정기");
    expect(resolveProductText(legacyProduct, "vi", "spec1")).toBe("360° 순환 관리");
    expect(resolveProductText(legacyProduct, "vi", "spec2")).toBe("거실용 케어");
  });
});
