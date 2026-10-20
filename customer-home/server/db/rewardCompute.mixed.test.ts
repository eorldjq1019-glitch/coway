import { describe, it, expect } from "vitest";
import { computePartnerTotals, toRewardItem, type RewardItem } from "./rewardCompute.js";
import { computeWithholding } from "../../shared/withholding.js";
import { computeCommission } from "./partnerSettings.js";

const testCommissionTable = [
  { track: "contract", minCount: 0, perUnitKrw: 200000, label: "1~2건" },
  { track: "contract", minCount: 3, perUnitKrw: 250000, label: "3건 이상" },
  { track: "referral", minCount: 0, perUnitKrw: 50000, label: "1~2건" },
  { track: "referral", minCount: 3, perUnitKrw: 70000, label: "3건 이상" },
];

describe("rewardCompute mixed month (S2)", () => {
  it("legacy 2·tier 소개 1·product_category 1 혼합 달: gross·세금·등급 건수 검증", () => {
    const rawConsultations = [
      {
        id: "c1",
        referralCode: "P_MIX",
        rewardTrack: "contract",
        rewardStatus: "approved",
        rewardContractNo: "CW1001",
        rewardPricingMode: "legacy",
      },
      {
        id: "c2",
        referralCode: "P_MIX",
        rewardTrack: "contract",
        rewardStatus: "approved",
        rewardContractNo: "CW1002",
        rewardPricingMode: "legacy",
      },
      {
        id: "c3",
        referralCode: "P_MIX",
        rewardTrack: "referral",
        rewardStatus: "approved",
        rewardPricingMode: "tier",
      },
      {
        id: "c4",
        referralCode: "P_MIX",
        rewardTrack: "contract",
        rewardStatus: "approved",
        rewardContractNo: "CW1004",
        rewardPricingMode: "product_category",
        rewardPricingSnapshot: { amount: 350000 },
      },
    ];

    const items = rawConsultations
      .map((c) => toRewardItem(c.id, c))
      .filter((it): it is RewardItem => it !== null);

    expect(items).toHaveLength(4);

    const totals = computePartnerTotals(items, testCommissionTable);
    expect(totals).toHaveLength(1);

    const p = totals[0];
    expect(p.partnerCode).toBe("P_MIX");

    // 총 건수: 계약 3건, 소개 1건
    expect(p.contracts).toBe(3);
    expect(p.referrals).toBe(1);

    // 등급 건수: product_category 1건 제외되어 계약 2건, 소개 1건
    expect(p.tierContracts).toBe(2);
    expect(p.tierReferrals).toBe(1);

    // 2건이므로 3건 이상 단가(250,000)가 아니라 1~2건 단가(200,000) 적용
    expect(p.contractUnitPrice).toBe(200000);
    expect(p.referralUnitPrice).toBe(50000);

    // gross = fixed(350,000) + tier contract(2 * 200,000) + tier referral(1 * 50,000) = 800,000
    const expectedGross = 350000 + 400000 + 50000;
    expect(p.grossAmount).toBe(expectedGross);

    // 원천징수는 gross 전체에 한 번
    const expectedWithholding = computeWithholding(expectedGross);
    expect(p.withholding).toBe(expectedWithholding.total);
    expect(p.netAmount).toBe(expectedGross - expectedWithholding.total);
  });

  it("회귀 방지: 순수 legacy 데이터 fixture는 S2 전후 동일한 gross 산출", () => {
    const legacyFixture = [
      {
        id: "leg1",
        referralCode: "P_LEG",
        rewardTrack: "contract",
        rewardStatus: "approved",
        rewardContractNo: "CW2001",
        rewardPricingMode: "legacy",
      },
      {
        id: "leg2",
        referralCode: "P_LEG",
        rewardTrack: "contract",
        rewardStatus: "approved",
        rewardContractNo: "CW2002",
        rewardPricingMode: "legacy",
      },
      {
        id: "leg3",
        referralCode: "P_LEG",
        rewardTrack: "referral",
        rewardStatus: "approved",
      },
    ];

    const items = legacyFixture
      .map((c) => toRewardItem(c.id, c))
      .filter((it): it is RewardItem => it !== null);

    const totals = computePartnerTotals(items, testCommissionTable);
    const directBreakdown = computeCommission(testCommissionTable, { contracts: 2, referrals: 1 });

    expect(totals[0].grossAmount).toBe(directBreakdown.grossAmount);
    expect(totals[0].contractUnitPrice).toBe(directBreakdown.contractPerUnit);
    expect(totals[0].referralUnitPrice).toBe(directBreakdown.referralPerUnit);
    expect(totals[0].withholding).toBe(computeWithholding(directBreakdown.grossAmount).total);
  });
});
