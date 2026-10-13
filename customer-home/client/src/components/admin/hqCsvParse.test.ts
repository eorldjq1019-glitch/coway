import { describe, it, expect } from "vitest";
import { parseHqCsv } from "./hqCsvParse";

const H = "판매자,일자,금액,모델,상태\n";

describe("parseHqCsv", () => {
  it("따옴표 안 천단위 쉼표를 한 칸으로 읽는다", () => {
    const r = parseHqCsv(H + '"CW1","2026-10-01","1,500,000","정수기","완료"');
    expect(r.rows).toEqual([{ sellerCode: "CW1", receivedAt: "2026-10-01", amount: 1500000, modelName: "정수기", status: "완료" }]);
    expect(r.skipped).toBe(0);
  });
  it("쉼표 없는 행도 정상", () => {
    const r = parseHqCsv(H + "CW2,2026-10-02,300000,비데,완료");
    expect(r.rows[0].amount).toBe(300000);
  });
  it("금액이 숫자가 아니면 건너뛴다", () => {
    const r = parseHqCsv(H + "CW3,2026-10-03,abc,비데,완료");
    expect(r.rows).toHaveLength(0);
    expect(r.skipped).toBe(1);
  });
  it("헤더만 있으면 행 0", () => {
    expect(parseHqCsv(H).rows).toHaveLength(0);
  });
});
