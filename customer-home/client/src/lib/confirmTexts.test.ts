import { describe, it, expect } from "vitest";
import { normalizePartners, calculateSettlementSummary, type PartnerSettlementRow } from "./confirmTexts";
import { computeWithholding } from "@shared/withholding";

describe("confirmTexts normalizePartners (NAV1)", () => {
  it("판매인코드가 없으면 partnerId를 code로 사용한다 (CW85BBG6)", () => {
    const rawData = [
      {
        partnerId: "CW85BBG6",
        name: "홍길동",
      },
    ];
    const [result] = normalizePartners(rawData);
    expect(result.partnerId).toBe("CW85BBG6");
    expect(result.code).toBe("CW85BBG6");
  });

  it("판매인코드(cowaySellerCode)가 있으면 우선 적용된다", () => {
    const rawData = [
      {
        partnerId: "CW85BBG6",
        cowaySellerCode: "SELLER77",
        name: "김영희",
      },
    ];
    const [result] = normalizePartners(rawData);
    expect(result.code).toBe("SELLER77");
  });

  it("판매인코드와 partnerId가 모두 없고 code만 있으면 code를 사용한다", () => {
    const rawData = [
      {
        code: "LEGACY_CODE",
        name: "이철수",
      },
    ];
    const [result] = normalizePartners(rawData);
    expect(result.code).toBe("LEGACY_CODE");
  });

  it("모든 코드가 없으면 '-'로 대체된다", () => {
    const rawData = [
      {
        name: "박민수",
      },
    ];
    const [result] = normalizePartners(rawData);
    expect(result.code).toBe("-");
  });

  describe("calculateSettlementSummary (PL-B3b-3)", () => {
    it("35,000원 행 3개의 합이 tax와 같고, computeWithholding(105000).total과 다르더라도 행별 합을 따른다", () => {
      const single = computeWithholding(35000);
      const partners: PartnerSettlementRow[] = [
        { partnerId: "p1", name: "파트너1", code: "P1", contracts: 1, referrals: 0, gross: 35000, net: single.net },
        { partnerId: "p2", name: "파트너2", code: "P2", contracts: 1, referrals: 0, gross: 35000, net: single.net },
        { partnerId: "p3", name: "파트너3", code: "P3", contracts: 1, referrals: 0, gross: 35000, net: single.net },
      ];
      const rowTaxSum = partners.reduce((s, p) => s + (p.gross - p.net), 0);
      const summary = calculateSettlementSummary(partners);

      expect(rowTaxSum).toBe(3450);
      expect(computeWithholding(105000).total).toBe(3460);
      expect(summary.tax).toBe(rowTaxSum);
      expect(summary.tax).not.toBe(computeWithholding(105000).total);
      expect(summary.gross - summary.tax).toBe(summary.net);
    });

    it("빈 배열 -> tax 0", () => {
      const summary = calculateSettlementSummary([]);
      expect(summary.tax).toBe(0);
      expect(summary.gross).toBe(0);
      expect(summary.net).toBe(0);
    });
  });
});
