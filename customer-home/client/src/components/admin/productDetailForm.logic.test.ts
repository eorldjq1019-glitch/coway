import { describe, it, expect } from "vitest";
import {
  moveItem,
  clampDetailImages,
  normalizeSpecs,
  MAX_DETAIL_IMAGES,
  MAX_SPEC_ROWS,
  type SpecTableRow,
} from "./productDetailForm.logic";

describe("productDetailForm.logic", () => {
  describe("moveItem", () => {
    it("위로 이동: index 1을 index 0과 맞바꾼다", () => {
      const list = ["a", "b", "c"];
      const result = moveItem(list, 1, "up");
      expect(result).toEqual(["b", "a", "c"]);
      expect(list).toEqual(["a", "b", "c"]); // 불변성 확인
    });

    it("위로 이동: index 0에서 위로 이동 시도 시 원래 배열 복사본을 반환한다", () => {
      const list = ["a", "b", "c"];
      const result = moveItem(list, 0, "up");
      expect(result).toEqual(["a", "b", "c"]);
    });

    it("아래로 이동: index 0을 index 1과 맞바꾼다", () => {
      const list = ["a", "b", "c"];
      const result = moveItem(list, 0, "down");
      expect(result).toEqual(["b", "a", "c"]);
    });

    it("아래로 이동: 마지막 인덱스에서 아래로 이동 시도 시 원래 배열 복사본을 반환한다", () => {
      const list = ["a", "b", "c"];
      const result = moveItem(list, 2, "down");
      expect(result).toEqual(["a", "b", "c"]);
    });

    it("유효하지 않은 인덱스 또는 빈 배열 처리", () => {
      expect(moveItem([], 0, "up")).toEqual([]);
      expect(moveItem(["a"], -1, "up")).toEqual(["a"]);
      expect(moveItem(["a"], 5, "down")).toEqual(["a"]);
    });
  });

  describe("clampDetailImages", () => {
    it("https:// URL만 남기고 http나 잘못된 문자열을 필터링한다", () => {
      const input = [
        "https://cdn.coway.com/image1.jpg",
        "http://insecure.com/image2.jpg",
        "  https://cdn.coway.com/image3.png  ",
        "ftp://example.com/file",
        "/local/path.jpg",
        "",
      ];
      const result = clampDetailImages(input);
      expect(result).toEqual([
        "https://cdn.coway.com/image1.jpg",
        "https://cdn.coway.com/image3.png",
      ]);
    });

    it("최대 80개로 개수를 제한한다", () => {
      const input = Array.from({ length: 95 }, (_, i) => `https://cdn.coway.com/img${i}.jpg`);
      const result = clampDetailImages(input);
      expect(result).toHaveLength(MAX_DETAIL_IMAGES);
      expect(result[0]).toBe("https://cdn.coway.com/img0.jpg");
      expect(result[MAX_DETAIL_IMAGES - 1]).toBe(`https://cdn.coway.com/img${MAX_DETAIL_IMAGES - 1}.jpg`);
    });


    it("빈 배열 또는 비배열 처리", () => {
      expect(clampDetailImages([])).toEqual([]);
      expect(clampDetailImages(null as any)).toEqual([]);
    });
  });

  describe("normalizeSpecs", () => {
    it("앞뒤 공백 제거 및 빈 행(label 또는 value가 빈 것)을 제거한다", () => {
      const input: SpecTableRow[] = [
        { label: "  정수 방식  ", value: "  나노트랩 필터  " },
        { label: "", value: "값만 있음" },
        { label: "항목만 있음", value: "   " },
        { label: "   ", value: "   " },
        { label: "크기", value: "180 x 340 x 385 mm" },
      ];
      const result = normalizeSpecs(input);
      expect(result).toEqual([
        { label: "정수 방식", value: "나노트랩 필터" },
        { label: "크기", value: "180 x 340 x 385 mm" },
      ]);
    });

    it("항목 40자, 값 200자로 초과 문자열을 자른다", () => {
      const longLabel = "A".repeat(50);
      const longValue = "B".repeat(250);
      const input: SpecTableRow[] = [{ label: longLabel, value: longValue }];
      const result = normalizeSpecs(input);
      expect(result).toHaveLength(1);
      expect(result[0].label).toHaveLength(40);
      expect(result[0].value).toHaveLength(200);
      expect(result[0].label).toBe("A".repeat(40));
      expect(result[0].value).toBe("B".repeat(200));
    });

    it("최대 60개 행으로 제한한다", () => {
      const input: SpecTableRow[] = Array.from({ length: 75 }, (_, i) => ({
        label: `스펙항목${i}`,
        value: `스펙값${i}`,
      }));
      const result = normalizeSpecs(input);
      expect(result).toHaveLength(MAX_SPEC_ROWS);
      expect(result[0]).toEqual({ label: "스펙항목0", value: "스펙값0" });
      expect(result[MAX_SPEC_ROWS - 1]).toEqual({
        label: `스펙항목${MAX_SPEC_ROWS - 1}`,
        value: `스펙값${MAX_SPEC_ROWS - 1}`,
      });
    });

    it("빈 배열 또는 비배열 처리", () => {
      expect(normalizeSpecs([])).toEqual([]);
      expect(normalizeSpecs(null as any)).toEqual([]);
    });
  });
});
