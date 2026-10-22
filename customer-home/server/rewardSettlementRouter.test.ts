import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockAuditLog, mockFeatureFlags, referralCodesStore } = vi.hoisted(() => {
  return {
    mockAuditLog: vi.fn(),
    mockFeatureFlags: vi.fn(),
    referralCodesStore: {} as Record<string, any>,
  };
});

vi.mock("./db/featureFlags.js", () => ({
  listFeatureFlags: mockFeatureFlags,
  listFeatureFlagsWithState: vi.fn(async () => ({ flags: await mockFeatureFlags(), state: "fresh" })),
}));

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>();
  return {
    ...actual,
    createAuditLog: mockAuditLog,
  };
});

vi.mock("./db/rewardPayout.js", () => ({
  setPartnerPaid: vi.fn(async () => ({ status: "paid", monthStatus: "paid" })),
  cancelConfirmedReward: vi.fn(async () => ({ result: "removed", rewardStatus: "void" })),
}));

vi.mock("./db/rewardHistory.js", () => ({
  partnerRewardHistory: vi.fn(async () => [
    { yearMonth: "2026-10", contracts: 1, referrals: 0, grossAmount: 200000, status: "confirmed", items: [] },
  ]),
}));

vi.mock("./db/rewardAdjustments.js", () => ({
  listAdjustments: vi.fn(async () => []),
  resolveAdjustment: vi.fn(async () => "approved"),
}));

vi.mock("./leadAccessHelpers.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>();
  return {
    ...actual,
    assertLeadAccessById: vi.fn(async () => ({ id: "lead-1" })),
  };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => ({
      doc: (id: string) => ({
        get: async () => ({
          exists: Boolean(referralCodesStore[id]),
          data: () => referralCodesStore[id],
        }),
      }),
      where: (field: string, _op: string, val: any) => ({
        limit: (_n: number) => ({
          get: async () => {
            const matches = Object.entries(referralCodesStore)
              .filter(([_, d]) => d[field] === val)
              .map(([id, d]) => ({ id, exists: true, data: () => d }));
            return { empty: matches.length === 0, docs: matches };
          },
        }),
      }),
    }),
  },
}));

import { rewardSettlementRouter } from "./routers/rewardSettlementRouter.js";

describe("rewardSettlementRouter", () => {
  const presidentCtx = {
    user: { id: "u-pres", openId: "open-pres", role: "president", email: "pres@coway.test" },
  } as any;

  const managerCtx = {
    user: { id: "u-mgr", openId: "open-mgr", role: "manager", branchId: "gangnam", email: "mgr@coway.test" },
  } as any;

  beforeEach(() => {
    vi.clearAllMocks();
    mockFeatureFlags.mockResolvedValue([]);
    for (const k of Object.keys(referralCodesStore)) delete referralCodesStore[k];
    referralCodesStore["RC_SAME"] = { code: "RC_SAME", branchId: "gangnam" };
    referralCodesStore["RC_OTHER"] = { code: "RC_OTHER", branchId: "jongno" };
  });

  it("1. setPartnerPaid를 manager가 호출하면 FORBIDDEN", async () => {
    const caller = rewardSettlementRouter.createCaller(managerCtx);
    await expect(
      caller.setPartnerPaid({ yearMonth: "2026-10", partnerId: "RC_SAME", paid: true })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("2. payout_settlement 플래그 없이 president 권한대로 정상 동작하고 agent는 FORBIDDEN", async () => {
    const caller = rewardSettlementRouter.createCaller(presidentCtx);
    const res = await caller.setPartnerPaid({ yearMonth: "2026-10", partnerId: "RC_SAME", paid: true });
    expect(res.status).toBe("paid");

    const agentCtx = {
      user: { id: "u-agent", openId: "open-agent", role: "agent", branchId: "gangnam", email: "agent@coway.test" },
    } as any;
    const agentCaller = rewardSettlementRouter.createCaller(agentCtx);
    await expect(
      agentCaller.setPartnerPaid({ yearMonth: "2026-10", partnerId: "RC_SAME", paid: true })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("3. partnerHistory 다른 지점 FORBIDDEN · 같은 지점 통과", async () => {
    const caller = rewardSettlementRouter.createCaller(managerCtx);
    // 다른 지점 (jongno vs gangnam)
    await expect(
      caller.partnerHistory({ partnerId: "RC_OTHER", months: ["2026-10"] })
    ).rejects.toThrow("다른 지점 회원의 실적은 조회할 수 없습니다.");

    // 같은 지점 (gangnam)
    const res = await caller.partnerHistory({ partnerId: "RC_SAME", months: ["2026-10"] });
    expect(res).toHaveLength(1);
    expect(res[0].grossAmount).toBe(200000);
  });

  it("4. months 13개 → BAD_REQUEST", async () => {
    const caller = rewardSettlementRouter.createCaller(managerCtx);
    const months13 = new Array(13).fill("2026-10");
    await expect(
      caller.partnerHistory({ partnerId: "RC_SAME", months: months13 })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("5. 성공 시 감사 로그 1회 호출", async () => {
    const caller = rewardSettlementRouter.createCaller(presidentCtx);
    const res = await caller.setPartnerPaid({
      yearMonth: "2026-10",
      partnerId: "RC_SAME",
      paid: true,
    });
    expect(res.status).toBe("paid");
    expect(mockAuditLog).toHaveBeenCalledTimes(1);
    expect(mockAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "settlement.partner_paid",
        entityType: "settlement",
        entityId: "2026-10_RC_SAME",
        afterJson: { partnerId: "RC_SAME", status: "paid", monthStatus: "paid" },
      })
    );
  });
});
