import { describe, expect, it, vi } from "vitest";
import { overviewRouter } from "./overview.js";

vi.mock("../db/overviewSummary.js", () => ({
  getOverviewSummary: vi.fn(async () => ({
    month: {
      contractCount: 5,
      contractMonthlyFee: 150000,
      fromQuote: 5,
      fromPlan: 0,
      missing: 0,
      feeBasis: { total: 150000, fromQuote: 5, fromPlan: 0, missing: 0 },
    },
    daily: [],
    byBranch: [],
    funnel: null,
    truncated: false,
  })),
}));

function createCaller(role: string) {
  return overviewRouter.createCaller({
    user: {
      openId: `user-${role}`,
      role,
      branchId: "b-gangnam",
    } as any,
  } as any);
}

describe("overview router authorization tests", () => {
  it("팀장(manager)은 FORBIDDEN 에러가 발생해야 한다", async () => {
    const caller = createCaller("manager");
    await expect(caller.summary({ days: 30 })).rejects.toThrowError(/사장님\(대표\) 이상의 권한이 필요합니다/);
  });

  it("지점장(branch_manager)도 FORBIDDEN 에러가 발생해야 한다", async () => {
    const caller = createCaller("branch_manager");
    await expect(caller.summary({ days: 30 })).rejects.toThrowError(/사장님\(대표\) 이상의 권한이 필요합니다/);
  });

  it("상담원(agent)도 FORBIDDEN 에러가 발생해야 한다", async () => {
    const caller = createCaller("agent");
    await expect(caller.summary({ days: 30 })).rejects.toThrowError(/사장님\(대표\) 이상의 권한이 필요합니다/);
  });

  it("대표(president)는 성공해야 한다", async () => {
    const caller = createCaller("president");
    const res = await caller.summary({ days: 30 });
    expect(res).toBeDefined();
    expect(res.month.contractCount).toBe(5);
    expect(res.month.contractMonthlyFee).toBe(150000);
  });

  it("개발자(super_admin)도 성공해야 한다", async () => {
    const caller = createCaller("super_admin");
    const res = await caller.summary({ days: 30 });
    expect(res).toBeDefined();
    expect(res.month.contractCount).toBe(5);
  });
});
