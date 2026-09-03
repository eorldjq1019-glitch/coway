import { describe, expect, it, vi, beforeEach } from "vitest";
import { computeReferralPayout, getMonthlySettlementSummary } from "./db/partnerSettlementExport";
import * as partnerReferralsDb from "./db/partnerReferrals";

describe("파트너스 정산 집계 및 3.3% 원천징수 정밀 산식 검증 (D3/R17)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("computeReferralPayout: 1원 단위 절사 및 3.3% 원천징수 정확성 검증", () => {
    // 7건 * 50,000원 = 350,000원
    const payout7 = computeReferralPayout(7, 50000);
    expect(payout7.grossAmount).toBe(350000);
    expect(payout7.incomeTax).toBe(10500); // 3%
    expect(payout7.localIncomeTax).toBe(1050); // 0.3%
    expect(payout7.netPayout).toBe(338450); // 96.7%
    expect(payout7.netPayout + payout7.incomeTax + payout7.localIncomeTax).toBe(payout7.grossAmount);

    // 1건 * 50,000원 = 50,000원
    const payout1 = computeReferralPayout(1, 50000);
    expect(payout1.grossAmount).toBe(50000);
    expect(payout1.incomeTax).toBe(1500);
    expect(payout1.localIncomeTax).toBe(150);
    expect(payout1.netPayout).toBe(48350);
    expect(payout1.netPayout + payout1.incomeTax + payout1.localIncomeTax).toBe(50000);
  });

  it("getMonthlySettlementSummary: 파트너별 월별 실적 집합 및 합산 무결성 검증", async () => {
    const mockCodes = [
      { id: "c1", code: "CW0001", ownerName: "파트너김", enabled: true, createdAt: new Date() },
      { id: "c2", code: "CW0002", ownerName: "파트너이", enabled: true, createdAt: new Date() },
    ];

    const mockUsages = [
      { id: "u1", referralCode: "CW0001", customerName: "고객1", monthlyTotal: 35000, productIds: ["p1"], createdAt: new Date("2026-09-02T10:00:00Z"), consultationId: "c1" },
      { id: "u2", referralCode: "CW0001", customerName: "고객2", monthlyTotal: 42000, productIds: ["p2"], createdAt: new Date("2026-09-03T11:00:00Z"), consultationId: "c2" },
      { id: "u3", referralCode: "CW0002", customerName: "고객3", monthlyTotal: 29000, productIds: ["p3"], createdAt: new Date("2026-09-03T12:00:00Z"), consultationId: "c3" },
      // 다른 달(8월) 실적은 이번달 9월 집계에서 제외되어야 함
      { id: "u4", referralCode: "CW0001", customerName: "고객4", monthlyTotal: 50000, productIds: ["p4"], createdAt: new Date("2026-08-15T09:00:00Z"), consultationId: "c4" },
    ];

    vi.spyOn(partnerReferralsDb, "listReferralCodes").mockResolvedValue(mockCodes as any);
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValue(mockUsages as any);

    const summary = await getMonthlySettlementSummary("2026-09");

    expect(summary.yearMonth).toBe("2026-09");
    expect(summary.totalDeals).toBe(3); // 9월 실적만 합산 (2건 + 1건)
    expect(summary.totalGrossAmount).toBe(150000); // 3건 * 50,000원

    const partnerKim = summary.records.find((r) => r.code === "CW0001");
    expect(partnerKim).toBeDefined();
    expect(partnerKim?.usageCount).toBe(2);
    expect(partnerKim?.grossAmount).toBe(100000);
    expect(partnerKim?.netPayout).toBe(96700);

    const partnerLee = summary.records.find((r) => r.code === "CW0002");
    expect(partnerLee).toBeDefined();
    expect(partnerLee?.usageCount).toBe(1);
    expect(partnerLee?.grossAmount).toBe(50000);
    expect(partnerLee?.netPayout).toBe(48350);

    expect(summary.totalNetAmount + summary.totalTaxAmount).toBe(summary.totalGrossAmount);
  });
});
