import { describe, it, expect } from "vitest";
import { productUpsertInput, productUpsertBaseSchema } from "./productUpsertSchema.js";

describe("productUpsertSchema", () => {
  const baseValidProduct = {
    id: "prod-test-01",
    sceneId: "living",
    name: "아이콘 정수기",
    category: "정수기",
    model: "CP-7210N",
    image: "https://example.com/icon.png",
    specs: ["가로 18cm 슬림 디자인", "100도 초고온수"],
    monthlyFee: 31900,
    status: "draft" as const,
  };

  describe("dimensions 스키마 검증", () => {
    it("크기 음수(-1) 입력 시 거부", () => {
      const res = productUpsertInput.safeParse({
        ...baseValidProduct,
        dimensions: { widthMm: -1 },
      });
      expect(res.success).toBe(false);
    });

    it("크기 소수(150.5) 입력 시 거부", () => {
      const res = productUpsertInput.safeParse({
        ...baseValidProduct,
        dimensions: { widthMm: 150.5 },
      });
      expect(res.success).toBe(false);
    });

    it("크기 0 입력 시 거부 (positive 정수)", () => {
      const res = productUpsertInput.safeParse({
        ...baseValidProduct,
        dimensions: { widthMm: 0 },
      });
      expect(res.success).toBe(false);
    });

    it("크기 10001 (최대 10000 초과) 입력 시 거부", () => {
      const res = productUpsertInput.safeParse({
        ...baseValidProduct,
        dimensions: { heightMm: 10001 },
      });
      expect(res.success).toBe(false);
    });

    it("알 수 없는 추가 키 입력 시 거부 (strict)", () => {
      const res = productUpsertInput.safeParse({
        ...baseValidProduct,
        dimensions: { widthMm: 180, unknownKey: "invalid" },
      });
      expect(res.success).toBe(false);
    });

    it("null 허용 (크기 지움)", () => {
      const res = productUpsertInput.safeParse({
        ...baseValidProduct,
        dimensions: null,
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.dimensions).toBeNull();
      }
    });

    it("정상 크기 객체 통과", () => {
      const res = productUpsertInput.safeParse({
        ...baseValidProduct,
        dimensions: { widthMm: 180, heightMm: 385, depthMm: 340 },
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.dimensions).toEqual({
          widthMm: 180,
          heightMm: 385,
          depthMm: 340,
        });
      }
    });
  });

  describe("i18n 스키마 검증 및 transform", () => {
    it("i18n에 ko 및 extra 필드가 있어도 통과하고 결과에서 빠짐", () => {
      const res = productUpsertInput.safeParse({
        ...baseValidProduct,
        i18n: {
          ko: { name: "한국어" },
          en: {
            name: "Icon Purifier",
            spec1: "Slim 18cm",
            extraField: "strip me",
          } as any,
          vi: {
            name: "Máy lọc nước Icon",
          },
        },
      });

      expect(res.success).toBe(true);
      if (res.success) {
        expect((res.data.i18n as any)?.ko).toBeUndefined();
        expect(res.data.i18n?.en).toEqual({
          name: "Icon Purifier",
          spec1: "Slim 18cm",
        });
        expect((res.data.i18n?.en as any)?.extraField).toBeUndefined();
        expect(res.data.i18n?.vi).toEqual({
          name: "Máy lọc nước Icon",
        });
      }
    });

    it("이상 데이터(긴 키, ko, null, 문자열 값, 여백 있는 값)도 통과하고 정상 언어만 정제하여 반환", () => {
      const res = productUpsertInput.safeParse({
        ...baseValidProduct,
        i18n: {
          toolongkey: {},
          ko: { name: "x" },
          en: null,
          ja: "str",
          vi: { name: " a ", extra: 1 },
        } as any,
      });

      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.i18n).toEqual({
          vi: { name: "a" },
        });
      }
    });

    it("i18n 키 31개 초과 시 거부", () => {
      const tooManyKeys: Record<string, unknown> = {};
      for (let i = 1; i <= 31; i++) {
        tooManyKeys[`lang${i}`] = { name: "test" };
      }
      const res = productUpsertInput.safeParse({
        ...baseValidProduct,
        i18n: tooManyKeys,
      });
      expect(res.success).toBe(false);
    });

    it("i18n 데이터 20,001자 초과 시 거부", () => {
      const giantString = "a".repeat(20005);
      const res = productUpsertInput.safeParse({
        ...baseValidProduct,
        i18n: {
          en: { name: giantString },
        },
      });
      expect(res.success).toBe(false);
    });
  });

  describe("sceneId 선택 항목 검증 (ADM1)", () => {
    it("sceneId 생략 시 정상 통과", () => {
      const { sceneId, ...noSceneProduct } = baseValidProduct;
      const res = productUpsertInput.safeParse(noSceneProduct);
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.sceneId).toBeUndefined();
      }
    });

    it("잘못된 sceneId (빈 문자열) 입력 시 거부", () => {
      const res = productUpsertInput.safeParse({
        ...baseValidProduct,
        sceneId: "",
      });
      expect(res.success).toBe(false);
    });

    it("유효한 sceneId 정상 통과", () => {
      const res = productUpsertInput.safeParse({
        ...baseValidProduct,
        sceneId: "kitchen",
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.sceneId).toBe("kitchen");
      }
    });
  });

  describe("정상 통과 전체 검증 (1건)", () => {
    it("dimensions와 i18n을 모두 포함한 완전한 제품 데이터 정상 통과", () => {
      const res = productUpsertInput.safeParse({
        ...baseValidProduct,
        dimensions: { widthMm: 180, heightMm: 385, depthMm: 340 },
        i18n: {
          en: { name: "Icon Water Purifier", spec1: "18cm slim", spec2: "100C Hot" },
          ja: { name: "アイコン浄水器" },
        },
      });

      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.id).toBe("prod-test-01");
        expect(res.data.dimensions).toEqual({ widthMm: 180, heightMm: 385, depthMm: 340 });
        expect(res.data.i18n?.en?.name).toBe("Icon Water Purifier");
        expect(res.data.i18n?.ja?.name).toBe("アイコン浄水器");
      }
    });
  });
});
