import { describe, it, expect } from "vitest";
import {
  matchHqSettlement,
  type HqSettlementRow,
  type OurReferralRecord,
} from "./db/hqSettlement.js";

describe("server/hqSettlement.match: 본사 실적표와 우리 추천 실적 매칭", () => {
  it("1. matched: 판매인 코드 일치 및 접수일 ±3일 이내 매칭 성공", () => {
    const hqRows: HqSettlementRow[] = [
      {
        id: "hq-1",
        sellerCode: "CW-SELLER-101",
        orderDate: "2026-08-10",
        modelName: "아이콘 정수기 2",
        status: "설치완료",
        settlementAmount: 50000,
      },
    ];

    const ourRows: OurReferralRecord[] = [
      {
        id: "our-1",
        sellerCode: "CW-SELLER-101",
        orderDate: "2026-08-12", // 2일 차이 (<= 3일)
        customerName: "홍길동",
        productName: "아이콘 정수기 2",
        estimatedAmount: 48350,
      },
    ];

    const result = matchHqSettlement(hqRows, ourRows);
    expect(result.matched).toHaveLength(1);
    expect(result.matched[0].hq.id).toBe("hq-1");
    expect(result.matched[0].ours.id).toBe("our-1");
    expect(result.matched[0].diffDays).toBe(2);
    expect(result.onlyHq).toHaveLength(0);
    expect(result.onlyOurs).toHaveLength(0);
  });

  it("2. onlyHq: 우리 쪽에 없는 본사 실적 건은 onlyHq로 분류", () => {
    const hqRows: HqSettlementRow[] = [
      {
        id: "hq-orphan",
        sellerCode: "CW-SELLER-999",
        orderDate: "2026-08-15",
        settlementAmount: 60000,
      },
    ];

    const ourRows: OurReferralRecord[] = [
      {
        id: "our-1",
        sellerCode: "CW-SELLER-101",
        orderDate: "2026-08-15",
        estimatedAmount: 50000,
      },
    ];

    const result = matchHqSettlement(hqRows, ourRows);
    expect(result.matched).toHaveLength(0);
    expect(result.onlyHq).toHaveLength(1);
    expect(result.onlyHq[0].id).toBe("hq-orphan");
    expect(result.onlyOurs).toHaveLength(1);
  });

  it("3. onlyOurs: 본사 실적표에 아직 잡히지 않은 우리 건은 onlyOurs로 분류", () => {
    const hqRows: HqSettlementRow[] = [];
    const ourRows: OurReferralRecord[] = [
      {
        id: "our-pending",
        sellerCode: "CW-SELLER-102",
        orderDate: "2026-08-20",
        estimatedAmount: 50000,
      },
    ];

    const result = matchHqSettlement(hqRows, ourRows);
    expect(result.matched).toHaveLength(0);
    expect(result.onlyHq).toHaveLength(0);
    expect(result.onlyOurs).toHaveLength(1);
    expect(result.onlyOurs[0].id).toBe("our-pending");
  });

  it("4. ±3일 경계값 검증: 3일 차이는 매칭, 4일 차이는 매칭 실패", () => {
    const hqRows: HqSettlementRow[] = [
      {
        id: "hq-exact-3",
        sellerCode: "CW-SELLER-201",
        orderDate: "2026-08-10",
        settlementAmount: 50000,
      },
      {
        id: "hq-diff-4",
        sellerCode: "CW-SELLER-202",
        orderDate: "2026-08-10",
        settlementAmount: 50000,
      },
    ];

    const ourRows: OurReferralRecord[] = [
      {
        id: "our-exact-3",
        sellerCode: "CW-SELLER-201",
        orderDate: "2026-08-13", // 3일 차이
        estimatedAmount: 50000,
      },
      {
        id: "our-diff-4",
        sellerCode: "CW-SELLER-202",
        orderDate: "2026-08-14", // 4일 차이
        estimatedAmount: 50000,
      },
    ];

    const result = matchHqSettlement(hqRows, ourRows);
    expect(result.matched).toHaveLength(1);
    expect(result.matched[0].hq.id).toBe("hq-exact-3");
    expect(result.matched[0].diffDays).toBe(3);

    expect(result.onlyHq).toHaveLength(1);
    expect(result.onlyHq[0].id).toBe("hq-diff-4");

    expect(result.onlyOurs).toHaveLength(1);
    expect(result.onlyOurs[0].id).toBe("our-diff-4");
  });
});
