import { describe, it, expect } from "vitest";
import {
  toRewardItem,
  computePartnerTotals,
  summarizeMonth,
  type RewardItem,
} from "./db/rewardCompute.js";

const sampleTable = [
  { track: "contract", minCount: 0, perUnitKrw: 200000, label: "10건 이하" },
  { track: "contract", minCount: 11, perUnitKrw: 220000, label: "11~15건" },
  { track: "referral", minCount: 0, perUnitKrw: 50000, label: "10건 이하" },
];

describe("rewardCompute", () => {
  it("toRewardItem이 requested·void·rewardTrack 없음·referralCode 없음을 null로 반환한다", () => {
    // 정상 변환
    const valid = toRewardItem("c1", {
      rewardStatus: "approved",
      referralCode: "P1",
      rewardTrack: "contract",
      rewardContractNo: "AB123456",
      rewardContractDate: "2026-10-01",
      leadStage: "won",
    });
    expect(valid).toEqual({
      consultationId: "c1",
      partnerCode: "P1",
      track: "contract",
      status: "approved",
      contractNoLast4: "3456",
      contractDate: "2026-10-01",
      leadStage: "won",
    });

    // requested -> null
    expect(toRewardItem("c2", { rewardStatus: "requested", referralCode: "P1", rewardTrack: "contract" })).toBeNull();
    // void -> null
    expect(toRewardItem("c3", { rewardStatus: "void", referralCode: "P1", rewardTrack: "contract" })).toBeNull();
    // rewardTrack 없음 -> null
    expect(toRewardItem("c4", { rewardStatus: "approved", referralCode: "P1" })).toBeNull();
    // referralCode 없음 -> null
    expect(toRewardItem("c5", { rewardStatus: "approved", rewardTrack: "contract" })).toBeNull();
    // 잘못된 상태 -> null
    expect(toRewardItem("c6", { rewardStatus: "pending", referralCode: "P1", rewardTrack: "contract" })).toBeNull();
    // 객체 아님 -> null
    expect(toRewardItem("c7", null)).toBeNull();
  });

  it("한 회원 계약 2·소개 1 → gross 450000, withholding 14850, net 435150", () => {
    // 전제: 입력에 같은 consultationId가 중복되어 들어오지 않는다는 전제 하에 배열 그대로 계산함
    const items: RewardItem[] = [
      { consultationId: "c1", partnerCode: "P1", track: "contract", status: "approved", contractNoLast4: "1111", contractDate: "2026-10-01", leadStage: "won" },
      { consultationId: "c2", partnerCode: "P1", track: "contract", status: "approved", contractNoLast4: "2222", contractDate: "2026-10-02", leadStage: "installed" },
      { consultationId: "c3", partnerCode: "P1", track: "referral", status: "approved", contractNoLast4: "3333", contractDate: "2026-10-03", leadStage: "won" },
    ];

    const totals = computePartnerTotals(items, sampleTable);
    expect(totals).toHaveLength(1);
    const p1 = totals[0];
    expect(p1.partnerCode).toBe("P1");
    expect(p1.contracts).toBe(2);
    expect(p1.referrals).toBe(1);
    expect(p1.contractUnitPrice).toBe(200000);
    expect(p1.referralUnitPrice).toBe(50000);
    expect(p1.grossAmount).toBe(450000);
    expect(p1.withholding).toBe(14850);
    expect(p1.netAmount).toBe(435150);
    expect(p1.items).toHaveLength(3);
  });

  it("두 회원 분리 및 partnerCode 오름차순 정렬", () => {
    const items: RewardItem[] = [
      { consultationId: "c1", partnerCode: "P_B", track: "contract", status: "approved", contractNoLast4: "1111", contractDate: "2026-10-01", leadStage: "won" },
      { consultationId: "c2", partnerCode: "P_A", track: "referral", status: "approved", contractNoLast4: "2222", contractDate: "2026-10-02", leadStage: "won" },
      { consultationId: "c3", partnerCode: "P_B", track: "referral", status: "approved", contractNoLast4: "3333", contractDate: "2026-10-03", leadStage: "won" },
    ];

    const totals = computePartnerTotals(items, sampleTable);
    expect(totals.map((t) => t.partnerCode)).toEqual(["P_A", "P_B"]);

    expect(totals[0].contracts).toBe(0);
    expect(totals[0].referrals).toBe(1);
    expect(totals[0].grossAmount).toBe(50000);

    expect(totals[1].contracts).toBe(1);
    expect(totals[1].referrals).toBe(1);
    expect(totals[1].grossAmount).toBe(250000);
  });

  it("summarizeMonth: 월 전체 합계 및 파트너 코드 목록 요약", () => {
    const items: RewardItem[] = [
      { consultationId: "c1", partnerCode: "P1", track: "contract", status: "approved", contractNoLast4: "1111", contractDate: "2026-10-01", leadStage: "won" },
      { consultationId: "c2", partnerCode: "P2", track: "referral", status: "approved", contractNoLast4: "2222", contractDate: "2026-10-02", leadStage: "won" },
    ];
    const totals = computePartnerTotals(items, sampleTable);
    const summary = summarizeMonth(totals);

    expect(summary.totalPartners).toBe(2);
    expect(summary.totalContracts).toBe(1);
    expect(summary.totalReferrals).toBe(1);
    expect(summary.grossAmount).toBe(250000);
    expect(summary.withholdingTax).toBe(totals[0].withholding + totals[1].withholding);
    expect(summary.netAmount).toBe(totals[0].netAmount + totals[1].netAmount);
    expect(summary.partnerCodes).toEqual(["P1", "P2"]);
  });
});
