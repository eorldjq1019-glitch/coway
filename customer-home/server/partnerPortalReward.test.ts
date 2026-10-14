import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockComputeCommission, state } = vi.hoisted(() => {
  const mockComputeCommission = vi.fn((tiers: any, counts: any) => ({
    contractPerUnit: 180000,
    contractGrossAmount: counts.contracts * 180000,
    referralPerUnit: 50000,
    referralGrossAmount: counts.referrals * 50000,
    grossAmount: counts.contracts * 180000 + counts.referrals * 50000,
  }));
  const state = {
    mockConsultations: [] as any[],
    mockSettlements: [] as any[],
    mockReferralCodes: {} as Record<string, any>,
  };
  return { mockComputeCommission, state };
});

vi.mock("./db/partnerSettings.js", () => ({
  getCommissionTiers: vi.fn(async () => [
    { track: "contract", minCount: 0, perUnitKrw: 180000, label: "기본 계약" },
    { track: "referral", minCount: 0, perUnitKrw: 50000, label: "기본 소개" },
  ]),
  computeCommission: mockComputeCommission,
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => ({
      doc: (id: string) => ({
        get: async () => ({
          exists: Boolean(state.mockReferralCodes[id]),
          data: () => state.mockReferralCodes[id],
        }),
      }),
      where: (field: string, _op: string, val: any) => ({
        orderBy: () => ({
          limit: (n: number) => ({
            get: async () => ({
              docs: state.mockSettlements.slice(0, n).map((d) => ({
                id: d.id,
                data: () => d,
              })),
            }),
          }),
        }),
        limit: (n: number) => ({
          get: async () => {
            if (colName === "consultationRequests") {
              const matched = state.mockConsultations.filter((c) => c[field] === val).slice(0, n);
              return {
                docs: matched.map((d) => ({
                  id: d.id,
                  data: () => d,
                })),
              };
            }
            return { docs: [] };
          },
        }),
      }),
    }),
  },
}));

import { getPartnerPortalSummary } from "./db/partnerPortal.js";

describe("partnerPortalReward — getPartnerPortalSummary 보상 기준", () => {
  beforeEach(() => {
    mockComputeCommission.mockClear();
    state.mockReferralCodes = {
      CODE_TEST: {
        code: "CODE_TEST",
        partnerId: "partner-1",
        branchId: "main",
        enabled: true,
      },
    };
    state.mockSettlements = [];
  });

  it("상담 4건(승인 계약 1·승인 소개 1·won 인데 미승인 1·void 1) → stats.contracts 1·referrals 1, computeCommission 이 { contracts:1, referrals:1 } 로 불림", async () => {
    state.mockConsultations = [
      { id: "c1", referralCode: "CODE_TEST", name: "고객1", phone: "01011112222", leadStage: "won", rewardStatus: "approved", rewardTrack: "contract" },
      { id: "c2", referralCode: "CODE_TEST", name: "고객2", phone: "01033334444", leadStage: "won", rewardStatus: "approved", rewardTrack: "referral" },
      { id: "c3", referralCode: "CODE_TEST", name: "고객3", phone: "01055556666", leadStage: "won", rewardStatus: "review", rewardTrack: "contract" },
      { id: "c4", referralCode: "CODE_TEST", name: "고객4", phone: "01077778888", leadStage: "lost", rewardStatus: "void", rewardTrack: "contract" },
    ];

    const summary = await getPartnerPortalSummary("partner-1", "CODE_TEST");

    expect(summary.stats.contracts).toBe(1);
    expect(summary.stats.referrals).toBe(1);
    expect(mockComputeCommission).toHaveBeenCalledWith(
      expect.anything(),
      { contracts: 1, referrals: 1 }
    );
    expect(summary.stats.commissionTotal).toBe(230000);
  });
});
