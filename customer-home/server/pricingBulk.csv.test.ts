import { describe, it, expect, vi } from "vitest";
import { splitCsvLine, importPriceTablesCsv } from "./db/pricingBulk.js";

vi.mock("./db/catalogCache.js", () => ({
  invalidateCatalogCache: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: vi.fn((col: string) => {
        if (col === "products") {
          return {
            get: vi.fn(async () => ({
              docs: [
                { id: "p1", data: () => ({ id: "p1", name: "아이콘" }) },
              ],
            })),
          };
        }
        return {
          doc: vi.fn(() => ({
            set: vi.fn(async () => {}),
            get: vi.fn(async () => ({ exists: false })),
          })),
        };
      }),
    },
  };
});

describe("pricingBulk.csv — splitCsvLine and unclosed quotes", () => {
  it("splitCsvLine 단위 케이스 검증", () => {
    expect(splitCsvLine('a,"b,c",d')).toEqual(["a", "b,c", "d"]);
    expect(splitCsvLine('a,"He said ""hi""",d')).toEqual(["a", 'He said "hi"', "d"]);
    expect(splitCsvLine('"x,y","",z')).toEqual(["x,y", "", "z"]);
    expect(splitCsvLine(",,")).toEqual(["", "", ""]);
    expect(splitCsvLine(" a , b ")).toEqual(["a", "b"]);
    expect(() => splitCsvLine('a,"unclosed,d')).toThrow("CSV_UNCLOSED_QUOTE");
  });

  it("importPriceTablesCsv: 미닫힘 따옴표 행 1개 + 정상 행 1개 처리", async () => {
    const csv = [
      "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version",
      'p1,"unclosed quote line,general,60,visit,35000,true,1',
      "p1,아이콘,general,60,visit,35000,true,1",
    ].join("\n");

    const res = await importPriceTablesCsv(csv, true, "tester");
    expect(res.invalidRows.length).toBe(1);
    expect(res.invalidRows[0].reason).toBe("CSV 따옴표가 닫히지 않았습니다");
    expect(res.invalidRows[0].rowNum).toBe(2);
    expect(res.validCount).toBe(1);
  });
});
