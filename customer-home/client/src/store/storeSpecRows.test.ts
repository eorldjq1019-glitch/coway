import { describe, expect, it } from "vitest";
import { specRows } from "./storePageLogic";

describe("specRows", () => {
  it("운영 형태 배열 3행 → 3행 그대로", () => {
    const product = {
      specsTable: [
        { label: "모델명", value: "CHP-5700R" },
        { label: "색상", value: "화이트" },
        { label: "크기", value: "260 x 505 x 500 mm" },
      ],
    };
    expect(specRows(product)).toEqual([
      { label: "모델명", value: "CHP-5700R" },
      { label: "색상", value: "화이트" },
      { label: "크기", value: "260 x 505 x 500 mm" },
    ]);
  });

  it("빈 label·빈 value 행 제외", () => {
    const product = {
      specsTable: [
        { label: "모델명", value: "CHP-5700R" },
        { label: "", value: "화이트" },
        { label: "  ", value: "블랙" },
        { label: "색상", value: "" },
        { label: "크기", value: "   " },
        { label: "무게", value: "10kg" },
      ],
    };
    expect(specRows(product)).toEqual([
      { label: "모델명", value: "CHP-5700R" },
      { label: "무게", value: "10kg" },
    ]);
  });

  it("객체 맵 { 무게: '10kg' } → 1행", () => {
    const product = {
      specsTable: {
        무게: "10kg",
      },
    };
    expect(specRows(product)).toEqual([{ label: "무게", value: "10kg" }]);
  });

  it("값이 객체인 항목 제외", () => {
    const product = {
      specsTable: {
        무게: "10kg",
        세부정보: { sub: "val" },
        배열정보: ["item1"],
        비고: "특이사항 없음",
      },
    };
    expect(specRows(product)).toEqual([
      { label: "무게", value: "10kg" },
      { label: "비고", value: "특이사항 없음" },
    ]);
  });

  it("specsTable 없고 specs ['', ''] → 0행", () => {
    const product = {
      specs: ["", ""],
    };
    expect(specRows(product)).toEqual([]);
  });

  it("null·undefined product → 0행", () => {
    expect(specRows(null)).toEqual([]);
    expect(specRows(undefined)).toEqual([]);
  });
});
