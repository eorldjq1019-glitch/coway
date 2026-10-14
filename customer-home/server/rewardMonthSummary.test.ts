import { describe, it, expect, vi, beforeEach } from "vitest";
import { monthRewardSummary, rewardHistoryOps } from "./db/rewardHistory.js";
import { rewardSettlementRouter } from "./routers/rewardSettlementRouter.js";

describe("rewardMonthSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. listBoardRows 목 2회원(계약2·소개1 / 0건) → records 1개·totalDeals 3·합계", async () => {
    vi.spyOn(rewardHistoryOps, "listBoardRows").mockResolvedValue({
      status: "open",
      items: [
        {
          partnerId: "P_ACTIVE",
          name: "우수회원",
          cowaySellerCode: "CW001",
          contracts: 2,
          referrals: 1,
          estimated: 500000,
          hqAmount: 483500,
          confirmedAt: null,
          paidAt: null,
          rewardStatus: "approved",
          lostStageCount: 0,
          unmapped: false,
          branchId: "gangnam",
        },
        {
          partnerId: "P_ZERO",
          name: "실적없음",
          cowaySellerCode: "CW002",
          contracts: 0,
          referrals: 0,
          estimated: 0,
          hqAmount: 0,
          confirmedAt: null,
          paidAt: null,
          rewardStatus: "none",
          lostStageCount: 0,
          unmapped: false,
          branchId: "gangnam",
        },
      ],
    });

    const res = await monthRewardSummary("2026-10");

    expect(res.configured).toBe(true);
    if (!res.configured) throw new Error("Expected configured: true");
    expect(res.yearMonth).toBe("2026-10");
    expect(res.totalDeals).toBe(3);
    expect(res.totalContracts).toBe(2);
    expect(res.totalReferrals).toBe(1);
    expect(res.totalGrossAmount).toBe(500000);
    expect(res.totalTaxAmount).toBe(16500);
    expect(res.totalNetAmount).toBe(483500);
    expect(res.records).toHaveLength(1);
    expect(res.records[0]).toEqual({
      code: "P_ACTIVE",
      partnerName: "우수회원",
      bankName: "—",
      accountNumber: "—",
      usageCount: 3,
      contracts: 2,
      referrals: 1,
      grossAmount: 500000,
      incomeTax: 15000,
      localIncomeTax: 1500,
      netPayout: 483500,
      rewardStatus: "approved",
    });
  });

  it("2. 수수료 미설정 오류 → { configured: false }", async () => {
    const error = new Error("수수료 CMS 미설정: contract 및 referral 트랙이 모두 필요합니다.");
    error.name = "CommissionNotConfiguredError";
    vi.spyOn(rewardHistoryOps, "listBoardRows").mockRejectedValue(error);

    const res = await monthRewardSummary("2026-10");

    expect(res).toEqual({ configured: false });
  });

  it("3. 지점 관리자는 자기 지점으로 호출(라우터 시험 1건)", async () => {
    const listSpy = vi.spyOn(rewardHistoryOps, "listBoardRows").mockResolvedValue({
      status: "open",
      items: [],
    });

    const managerCtx = {
      user: {
        id: "u-mgr",
        openId: "open-mgr",
        role: "manager",
        branchId: "gangnam",
        email: "mgr@coway.test",
      },
    } as any;

    const caller = rewardSettlementRouter.createCaller(managerCtx);
    const res = await caller.monthSummary({ yearMonth: "2026-10" });

    expect(listSpy).toHaveBeenCalledWith("2026-10", "gangnam");
    expect(res.configured).toBe(true);
  });
});
