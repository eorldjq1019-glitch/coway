import { describe, it, expect } from "vitest";
import {
  ProductVariantsSchema,
  ProductSceneImagesSchema,
  ProductDimensionsSchema,
  productPricingFieldsSchema,
} from "./db/productPricingSchema.js";

describe("server/db/productPricingSchema 단위 테스트", () => {
  it("1. variants의 isDefault가 2개 이상이면 거부", () => {
    const invalidVariants = [
      { id: "v1", colorName: "화이트", productImage: "w.jpg", isDefault: true, status: "active" as const },
      { id: "v2", colorName: "블랙", productImage: "b.jpg", isDefault: true, status: "active" as const },
    ];
    expect(() => ProductVariantsSchema.parse(invalidVariants)).toThrow(
      "variants는 isDefault가 정확히 1개여야 합니다."
    );
  });

  it("2. variants의 isDefault가 0개여도 복수 variant 시 거부", () => {
    const invalidVariants = [
      { id: "v1", colorName: "화이트", productImage: "w.jpg", isDefault: false, status: "active" as const },
      { id: "v2", colorName: "블랙", productImage: "b.jpg", isDefault: false, status: "active" as const },
    ];
    expect(() => ProductVariantsSchema.parse(invalidVariants)).toThrow();
  });

  it("3. discontinued(단종) 색상이 기본(default) 색상이면 거부", () => {
    const invalidVariants = [
      { id: "v1", colorName: "그레이", productImage: "g.jpg", isDefault: true, status: "discontinued" as const },
    ];
    expect(() => ProductVariantsSchema.parse(invalidVariants)).toThrow(
      "discontinued(단종) 상태인 색상은 기본(default) 색상으로 지정할 수 없습니다."
    );
  });

  it("4. aliases 소문자 정규화 검증", () => {
    const variants = [
      {
        id: "v1",
        colorName: "스노우 화이트",
        aliases: ["SNOW WHITE", " White "],
        productImage: "w.jpg",
        isDefault: true,
        status: "active" as const,
      },
    ];
    const parsed = ProductVariantsSchema.parse(variants);
    expect(parsed[0].aliases).toEqual(["snow white", "white"]);
  });

  it("5. 알 수 없는 housing ID 거부", () => {
    const invalidScene = {
      v1: {
        studio: "studio.jpg",
        unknownRoom: "unknown.jpg",
      },
    };
    expect(() => ProductSceneImagesSchema.parse(invalidScene)).toThrow();
  });

  it("6. dimensions 음수 거부 및 생략 허용", () => {
    // 생략 허용
    expect(ProductDimensionsSchema.parse(undefined)).toBeUndefined();
    expect(ProductDimensionsSchema.parse({})).toEqual({});

    // 양수 통과
    const validDims = { widthMm: 200, heightMm: 400, depthMm: 300 };
    expect(ProductDimensionsSchema.parse(validDims)).toEqual(validDims);

    // 음수 거부
    expect(() => ProductDimensionsSchema.parse({ widthMm: -100 })).toThrow();
  });

  it("7. productPricingFieldsSchema 통합 검증 통과", () => {
    const valid = productPricingFieldsSchema.parse({
      variants: [
        { id: "v1", colorName: "기본", productImage: "img.jpg", isDefault: true, status: "active" },
      ],
      sceneImages: {
        v1: { studio: "s.jpg", tworoom: "t.jpg", apt84: "a.jpg" },
      },
    });
    expect(valid.variants?.length).toBe(1);
    expect(valid.sceneImages?.v1?.studio).toBe("s.jpg");
  });
});
