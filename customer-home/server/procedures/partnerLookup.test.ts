import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../db.js", () => ({
  listReferralCodes: vi.fn(),
}));

import { listReferralCodes } from "../db.js";
import { searchPartners } from "./partnerLookup.js";
import { router } from "../_core/trpc.js";

const testRouter = router({
  searchPartners,
});

describe("searchPartners 지점 격리", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("president 권한은 전체 referral codes를 조회한다", async () => {
    const mockList = vi.mocked(listReferralCodes);
    mockList.mockResolvedValueOnce([
      { code: "ALL1", label: "전체파트너", ownerName: "홍길동", enabled: true } as any,
    ]);

    const caller = testRouter.createCaller({
      user: { openId: "u_pres", role: "president", branchId: "hq" },
    } as any);

    const result = await caller.searchPartners({ query: "홍길동" });

    expect(mockList).toHaveBeenCalledWith();
    expect(result).toHaveLength(1);
    expect(result[0].code).toBe("ALL1");
  });

  it("지점 소속 상담원은 자기 지점 referral codes만 조회한다", async () => {
    const mockList = vi.mocked(listReferralCodes);
    mockList.mockResolvedValueOnce([
      { code: "GANGNAM1", label: "강남파트너", ownerName: "이순신", branchId: "branch-gangnam", enabled: true } as any,
    ]);

    const caller = testRouter.createCaller({
      user: { openId: "u_agent", role: "agent", branchId: "branch-gangnam" },
    } as any);

    const result = await caller.searchPartners({ query: "이순신" });

    expect(mockList).toHaveBeenCalledWith(["branch-gangnam"]);
    expect(result).toHaveLength(1);
    expect(result[0].code).toBe("GANGNAM1");
  });
});
