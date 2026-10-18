import { describe, it, expect } from "vitest";
import {
  buildDimensionsPayload,
  normalizeI18nPayload,
} from "../components/admin/AdminProductForm";

describe("AdminProductForm payload builders", () => {
  describe("buildDimensionsPayload", () => {
    it("가로/높이/깊이 3개 값이 모두 양의 정수면 객체 반환", () => {
      const res = buildDimensionsPayload({
        widthMm: 180,
        heightMm: 385,
        depthMm: 340,
      });
      expect(res).toEqual({
        widthMm: 180,
        heightMm: 385,
        depthMm: 340,
      });
    });

    it("일부 값만 양의 정수로 제공된 경우 해당 키만 포함한 객체 반환", () => {
      const res = buildDimensionsPayload({
        widthMm: 200,
        heightMm: "",
        depthMm: undefined,
      });
      expect(res).toEqual({ widthMm: 200 });
    });

    it("문자열로 입력된 양의 정수도 정상 변환", () => {
      const res = buildDimensionsPayload({
        widthMm: " 150 ",
        heightMm: "300",
        depthMm: "",
      });
      expect(res).toEqual({ widthMm: 150, heightMm: 300 });
    });

    it("유효한 양의 정수가 하나도 없으면 null 반환 (서버 merge 삭제용)", () => {
      expect(buildDimensionsPayload({})).toBeNull();
      expect(buildDimensionsPayload(null)).toBeNull();
      expect(buildDimensionsPayload(undefined)).toBeNull();
      expect(
        buildDimensionsPayload({
          widthMm: 0,
          heightMm: -10,
          depthMm: "invalid",
        })
      ).toBeNull();
    });
  });

  describe("normalizeI18nPayload", () => {
    it("7개 지원 언어(en·ms·th·id·vi·zh·ja) 및 필드(name·spec1·spec2) 정상 정규화 및 trim", () => {
      const input = {
        en: { name: " Icon Purifier ", spec1: " Slim design ", spec2: " Quiet " },
        ja: { name: " アイコン浄水器 " },
      };
      const res = normalizeI18nPayload(input);
      expect(res).toEqual({
        en: { name: "Icon Purifier", spec1: "Slim design", spec2: "Quiet" },
        ja: { name: "アイコン浄水器" },
      });
    });

    it("ko(한국어) 및 미지원 언어는 결과에서 제거", () => {
      const input = {
        ko: { name: "아이콘 정수기" },
        fr: { name: "Purificateur" },
        en: { name: "Icon Purifier" },
      };
      const res = normalizeI18nPayload(input);
      expect(res).toEqual({
        en: { name: "Icon Purifier" },
      });
      expect((res as any).ko).toBeUndefined();
      expect((res as any).fr).toBeUndefined();
    });

    it("name·spec1·spec2 외의 extra 필드는 제거", () => {
      const input = {
        en: {
          name: "Icon Purifier",
          extraField: "should be stripped",
          another: 123,
        },
      };
      const res = normalizeI18nPayload(input);
      expect(res).toEqual({
        en: { name: "Icon Purifier" },
      });
      expect((res.en as any).extraField).toBeUndefined();
    });

    it("빈 문자열, 공백만 있는 문자열, null 필드 제거 및 빈 언어 객체 자체 제거", () => {
      const input = {
        en: { name: "", spec1: "   ", spec2: null },
        th: { name: "เครื่องกรองน้ำ", spec1: "" },
      };
      const res = normalizeI18nPayload(input);
      expect(res).toEqual({
        th: { name: "เครื่องกรองน้ำ" },
      });
      expect(res.en).toBeUndefined();
    });

    it("null 또는 undefined 또는 객체가 아닐 때 빈 객체 반환", () => {
      expect(normalizeI18nPayload(null)).toEqual({});
      expect(normalizeI18nPayload(undefined)).toEqual({});
      expect(normalizeI18nPayload("string")).toEqual({});
    });
  });
});
