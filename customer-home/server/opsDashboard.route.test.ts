import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const mockLeadDocs: any[] = [];
const mockUserDocs: any[] = [];
let whereCalls: any[] = [];

const createMockQuery = (getDocs: () => any[]) => {
  const q: any = {
    where: vi.fn((...args: any[]) => {
      whereCalls.push(args);
      return q;
    }),
    orderBy: vi.fn(() => q),
    limit: vi.fn(() => q),
    get: vi.fn(async () => {
      const docs = getDocs();
      return {
        docs: docs.map((d) => ({ id: d.id, data: () => d })),
        size: docs.length,
      };
    }),
  };
  return q;
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((name: string) => {
      if (name === "consultationRequests") return createMockQuery(() => mockLeadDocs);
      if (name === "users") return createMockQuery(() => mockUserDocs);
      return createMockQuery(() => []);
    }),
  },
}));

const mockLoadAnalytics = vi.fn();
vi.mock("./db/analyticsSummary.js", () => ({
  loadAnalyticsSummary: (params: any) => mockLoadAnalytics(params),
  computeAnalyticsSummary: vi.fn(),
}));

import { opsDashboardRouter } from "./routers/opsDashboard.js";

function callerFor(user: any) {
  return opsDashboardRouter.createCaller({ user, req: {} as any, res: {} as any } as any);
}

describe("OPS1: opsDashboard 라우터 및 지점 스코프 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLeadDocs.length = 0;
    mockUserDocs.length = 0;
    whereCalls = [];
  });

  it("⑧ 93일 BAD_REQUEST·2026-02-30 BAD_REQUEST", async () => {
    const caller = callerFor({ role: "president" });

    // 93일 초과 (94일)
    await expect(
      caller.summary({ from: "2026-01-01", to: "2026-04-04" })
    ).rejects.toThrowError(
      expect.objectContaining({ code: "BAD_REQUEST", message: expect.stringContaining("92일") })
    );

    // 2026-02-30 실제 없는 날짜
    await expect(
      caller.summary({ from: "2026-02-30", to: "2026-03-05" })
    ).rejects.toThrowError(
      expect.objectContaining({ code: "BAD_REQUEST", message: expect.stringContaining("존재하지 않는 날짜") })
    );
  });

  it("⑨ 지점 매니저가 다른 branchId 넣어도 자기 지점으로 쿼리", async () => {
    const caller = callerFor({ role: "manager", branchId: "gangnam" });
    await caller.summary({ from: "2026-10-10", to: "2026-10-15", branchId: "bundang" });

    // where 에 "branchId", "==", "gangnam" 이 전달되었고 bundang 은 무시되었는지 검증
    const branchFilter = whereCalls.find((w) => w[0] === "branchId" && w[1] === "==");
    expect(branchFilter).toBeDefined();
    expect(branchFilter[2]).toBe("gangnam");
    expect(whereCalls.some((w) => w[2] === "bundang")).toBe(false);
  });

  it("⑩ 지점 사용자 응답 visitors null(방문 로더 호출 0회)", async () => {
    const caller = callerFor({ role: "manager", branchId: "gangnam" });
    const res = await caller.summary({ from: "2026-10-10", to: "2026-10-15" });

    expect(mockLoadAnalytics).not.toHaveBeenCalled();
    expect(res.kpi.visitors).toBeNull();
    expect(res.devices).toBeNull();
    expect(res.funnel.find((f) => f.step === "visit")?.count).toBeNull();
  });

  it("⑪ 5001건 → leads 5000·leadTruncated", async () => {
    // 5001건의 리드 생성
    for (let i = 0; i < 5001; i++) {
      mockLeadDocs.push({
        id: `lead_${i}`,
        createdAt: new Date("2026-10-12T10:00:00+09:00"),
        status: "new",
      });
    }

    const caller = callerFor({ role: "president" });
    const res = await caller.summary({ from: "2026-10-10", to: "2026-10-15" });

    expect(res.leadTruncated).toBe(true);
    expect(res.kpi.leads).toBe(5000);
  });

  it("⑫ agent 역할 호출 FORBIDDEN", async () => {
    const caller = callerFor({ role: "agent", branchId: "gangnam" });
    await expect(
      caller.summary({ from: "2026-10-10", to: "2026-10-15" })
    ).rejects.toThrowError(
      expect.objectContaining({ code: "FORBIDDEN" })
    );
  });
});
