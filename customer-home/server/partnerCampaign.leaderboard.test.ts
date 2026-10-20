import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  settlements: vi.fn(),
  usages: vi.fn(),
  inactive: vi.fn(),
}));

vi.mock("./db/partnerSettlements.js", () => ({
  listPartnerSettlementsForMonth: h.settlements,
}));

vi.mock("./db/partnerReferrals.js", () => ({
  listReferralUsages: h.usages,
}));

vi.mock("./db/partnerAnalytics.js", () => ({
  getInactivePartners: h.inactive,
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      where: vi.fn(() => ({
        limit: vi.fn(() => ({
          get: vi.fn(async () => ({ empty: true, docs: [] })),
        })),
      })),
    })),
  },
}));

import { partnerCampaignRouter } from "./routers/partnerCampaignRouter.js";
import { monthKeyKst } from "../shared/kst.js";

const currentYm = monthKeyKst();
const caller = (role: string, branchId = "gangnam") => ({
  user: { openId: `${role}-1`, role, branchId },
}) as any;

describe("partnerCampaign.leaderboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.inactive.mockResolvedValue([]);
  });

  it("1. 순위는 projection gross(estimated) 기준으로 정렬된다", async () => {
    h.settlements.mockResolvedValue([
      { partnerId: "p_low", name: "하위파트너", estimated: 100000, hqAmount: 96700, contracts: 1, confirmedAt: null },
      { partnerId: "p_high", name: "상위파트너", estimated: 500000, hqAmount: 483500, contracts: 3, confirmedAt: "2026-10-15T00:00:00.000Z" },
      { partnerId: "p_mid", name: "중위파트너", estimated: 300000, hqAmount: 290100, contracts: 2, confirmedAt: null },
    ]);
    h.usages.mockResolvedValue([
      { referralCode: "p_high", createdAt: new Date().toISOString() },
      { referralCode: "p_high", createdAt: new Date().toISOString() },
      { referralCode: "p_mid", createdAt: new Date().toISOString() },
    ]);

    const res = await partnerCampaignRouter.createCaller(caller("president")).leaderboard();
    expect(res.topPartners).toHaveLength(3);
    expect(res.topPartners[0].code).toBe("p_high");
    expect(res.topPartners[0].amount).toBe(500000);
    expect(res.topPartners[0].confirmed).toBe(true);
    expect(res.topPartners[0].leads).toBe(2);

    expect(res.topPartners[1].code).toBe("p_mid");
    expect(res.topPartners[1].amount).toBe(300000);
    expect(res.topPartners[1].confirmed).toBe(false);
    expect(res.topPartners[1].leads).toBe(1);

    expect(res.topPartners[2].code).toBe("p_low");
    expect(res.topPartners[2].amount).toBe(100000);
    expect(res.topPartners[2].confirmed).toBe(false);
  });

  it("2. 지점 관리자는 본인 지점 스코프로 전달된다", async () => {
    h.settlements.mockResolvedValue([]);
    h.usages.mockResolvedValue([]);

    await partnerCampaignRouter.createCaller(caller("manager", "jongno")).leaderboard();
    expect(h.settlements).toHaveBeenCalledWith(currentYm, "jongno");
    expect(h.inactive).toHaveBeenCalledWith(30, ["jongno"]);
  });
});
