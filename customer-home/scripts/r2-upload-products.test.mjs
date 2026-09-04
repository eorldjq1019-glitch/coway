import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  parseProductPath,
  toSlug,
  toProductSlug,
  toColorSlug,
  buildR2Key,
  getCategorySlug,
  toDisplayName,
} from "../shared/productImageSlug.ts";
import { productImageManifestSchema } from "../shared/productImageManifest.schema.ts";

describe("r2-upload-products parser & slug tests", () => {
  describe("파일명 파서 8케이스", () => {
    it("케이스 1: 색상 약어가 있는 경우 (CHPI-5820L_GR)", () => {
      const rel = "정수기/스탠드형/아이스 스탠드 3.0/페블 그레이_CHPI-5820L_GR.png";
      const parsed = parseProductPath(rel);
      assert.ok(!("error" in parsed));
      assert.equal(parsed.category, "정수기");
      assert.equal(parsed.categorySlug, "purifier");
      assert.equal(parsed.subtype, "스탠드형");
      assert.equal(parsed.product, "아이스 스탠드 3.0");
      assert.equal(parsed.colorName, "페블 그레이");
      assert.equal(parsed.modelCode, "CHPI-5820L");
      assert.equal(parsed.colorAbbr, "GR");
    });

    it("케이스 2: 색상 약어가 없는 경우 (CHP-7200N)", () => {
      const rel = "정수기/아이콘/화이트_CHP-7200N.png";
      const parsed = parseProductPath(rel);
      assert.ok(!("error" in parsed));
      assert.equal(parsed.colorName, "화이트");
      assert.equal(parsed.modelCode, "CHP-7200N");
      assert.equal(parsed.colorAbbr, null);
    });

    it("케이스 3: 공백 및 트림 처리", () => {
      const rel = "공기청정기/ 노블 공기청정기 /  샌드 베이지 _ AP-3021D_BG .png";
      const parsed = parseProductPath(rel);
      assert.ok(!("error" in parsed));
      assert.equal(parsed.product, "노블 공기청정기");
      assert.equal(parsed.colorName, "샌드 베이지");
      assert.equal(parsed.modelCode, "AP-3021D");
      assert.equal(parsed.colorAbbr, "BG");
    });

    it("케이스 4: 괄호 및 특수문자 포함 제품명/색상명", () => {
      const rel = "공기청정기/공기청정기S (45㎡)/(스탠드) 웜 그레이_AP-1522C.png";
      const parsed = parseProductPath(rel);
      assert.ok(!("error" in parsed));
      assert.equal(parsed.product, "공기청정기S (45㎡)");
      assert.equal(parsed.colorName, "(스탠드) 웜 그레이");
      assert.equal(parsed.modelCode, "AP-1522C");
    });

    it("케이스 5: 슬래시 포함 모델코드 (_V2/WT)", () => {
      const rel = "정수기/노블 정수기/아이보리_CHP-5800L_V2/WT.png";
      const parsed = parseProductPath(rel);
      assert.ok(!("error" in parsed));
      assert.equal(parsed.colorName, "아이보리");
      assert.equal(parsed.colorAbbr, "WT");
      assert.ok(parsed.modelCode.includes("CHP-5800L"));
      assert.ok(!parsed.modelCode.includes("/"), "슬래시는 안전하게 대시(-)로 치환되거나 제거되어야 함");
    });

    it("케이스 6: 서브타입이 있는 4단계 경로 (카테고리/서브타입/제품/파일명)", () => {
      const rel = "정수기/데스크탑형/아이콘 정수기 2/포슬린 화이트_CHP-7211N_WT.png";
      const parsed = parseProductPath(rel);
      assert.ok(!("error" in parsed));
      assert.equal(parsed.subtype, "데스크탑형");
      assert.equal(parsed.product, "아이콘 정수기 2");
    });

    it("케이스 7: 서브타입이 없는 3단계 경로 (카테고리/제품/파일명)", () => {
      const rel = "가습기/듀얼클린 가습공기청정기/화이트_APMS-1020A.png";
      const parsed = parseProductPath(rel);
      assert.ok(!("error" in parsed));
      assert.equal(parsed.subtype, null);
      assert.equal(parsed.product, "듀얼클린 가습공기청정기");
      assert.equal(parsed.categorySlug, "humidifier");
    });

    it("케이스 8: 3글자 색상 약어 (GGR)", () => {
      const rel = "공기청정기/노블 공기청정기2 (100㎡)/가든 그레이_AP-3024H_GGR.png";
      const parsed = parseProductPath(rel);
      assert.ok(!("error" in parsed));
      assert.equal(parsed.modelCode, "AP-3024H");
      assert.equal(parsed.colorAbbr, "GGR");
    });
  });

  describe("slug 안정성 (같은 입력 -> 같은 키, 한글 비포함)", () => {
    it("같은 제품명은 항상 동일한 8글자 p- 해시 슬러그 반환", () => {
      const slug1 = toProductSlug("아이스 스탠드 3.0");
      const slug2 = toProductSlug("아이스 스탠드 3.0");
      assert.equal(slug1, slug2);
      assert.ok(/^p-[a-f0-9]{8}$/.test(slug1));
    });

    it("buildR2Key는 full/thumb 및 영문 슬러그를 안정적으로 조합", () => {
      const keyFull = buildR2Key({
        category: "정수기",
        product: "아이스 스탠드 3.0",
        modelCode: "CHPI-5820L",
        colorName: "페블 그레이",
        colorAbbr: "GR",
        size: "full",
      });

      const keyThumb = buildR2Key({
        category: "정수기",
        product: "아이스 스탠드 3.0",
        modelCode: "CHPI-5820L",
        colorName: "페블 그레이",
        colorAbbr: "GR",
        size: "thumb",
      });

      assert.equal(keyFull, "products/purifier/p-cc8ab7e7/CHPI-5820L_gr.full.webp");
      assert.equal(keyThumb, "products/purifier/p-cc8ab7e7/CHPI-5820L_gr.thumb.webp");
      assert.ok(!/[가-힣]/.test(keyFull), "R2 키에 한글이 포함되어서는 안 됨");
    });

    it("toSlug 함수 안정성", () => {
      assert.equal(toSlug("simple-test"), "simple-test");
      assert.equal(toSlug("Simple_Test 123"), "simple-test-123");
      const korSlug = toSlug("정수기 카테고리");
      assert.ok(/^s-[a-f0-9]{8}$/.test(korSlug));
    });
  });

  describe("매니페스트 스키마 검증 (zod)", () => {
    it("올바른 구조의 매니페스트를 통과시킨다", () => {
      const validSample = {
        generatedAt: new Date().toISOString(),
        baseUrl: "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev",
        categories: {
          purifier: {
            products: [
              {
                name: "아이스 스탠드 3.0",
                subtype: "스탠드형",
                modelCodes: ["CHPI-5820L"],
                images: [
                  {
                    modelCode: "CHPI-5820L",
                    colorName: "페블 그레이",
                    colorCode: "GR01",
                    prdno: "1001",
                    full: "products/purifier/p-cc8ab7e7/CHPI-5820L_gr.full.webp",
                    thumb: "products/purifier/p-cc8ab7e7/CHPI-5820L_gr.thumb.webp",
                    sha1: "abcdef123456",
                  },
                ],
              },
            ],
          },
        },
      };

      const parsed = productImageManifestSchema.safeParse(validSample);
      assert.ok(parsed.success);
    });

    it("잘못된 형식(baseUrl 누락 등)은 거절한다", () => {
      const invalid = {
        generatedAt: "invalid-date",
        categories: {},
      };
      const parsed = productImageManifestSchema.safeParse(invalid);
      assert.ok(!parsed.success);
    });
  });

  describe("toDisplayName 4케이스", () => {
    it("케이스 1: 모델코드 접두 및 언더스코어·연속 공백 정리 (AIS_아이스_ 3.0)", () => {
      assert.equal(toDisplayName("AIS_아이스_ 3.0"), "아이스 3.0");
    });

    it("케이스 2: 언더스코어 앞뒤 공백 및 자연기화식 정리 (노블 가습기 _자연기화식)", () => {
      assert.equal(toDisplayName("노블 가습기 _자연기화식"), "노블 가습기 자연기화식");
    });

    it("케이스 3: 언더스코어로 구분된 모델 서브타입 (스킨플러스 연수기_일반형)", () => {
      assert.equal(toDisplayName("스킨플러스 연수기_일반형"), "스킨플러스 연수기 일반형");
    });

    it("케이스 4: 복수 언더스코어가 포함된 브랜드 모델명 (BEREX 마이 프레임 기본형 _플랫_볼륨)", () => {
      assert.equal(
        toDisplayName("BEREX 마이 프레임 기본형 _플랫_볼륨"),
        "BEREX 마이 프레임 기본형 플랫 볼륨"
      );
    });
  });
});

