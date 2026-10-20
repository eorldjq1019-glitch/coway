import { beforeEach, describe, expect, it, vi } from "vitest";

const sets: Array<{ id: string; data: any; opts: any }> = [];
let docsByCollection: Record<string, Record<string, any>> = {};
let wonDocs: any[] = [];

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { increment: (n: number) => ({ __inc: n }) },
  Timestamp: { fromDate: (d: Date) => ({ __ts: d }) },
}));
vi.mock("../shared/kst.js", () => ({ ymdKst: () => "2026-10-13" }));
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => ({
      doc: (id: string) => ({
        set: async (data: any, opts: any) => { sets.push({ id, data, opts }); },
        get: async () => {
          const d = docsByCollection[name]?.[id];
          return { exists: !!d, data: () => d };
        },
      }),
      where: () => {
        const q = { limit: () => q, get: async () => ({ docs: wonDocs.map((d) => ({ data: () => d })) }) };
        return q;
      },
    }),
  },
}));

import { getMonthlyWonRevenue, getTodayCallCounts, incrementTodayCalls } from "./db/agentDailyStats";

beforeEach(() => { sets.length = 0; docsByCollection = {}; wonDocs = []; });

describe("agentDailyStats", () => {
  it("incrementTodayCalls: {openId}_{오늘} merge + increment", async () => {
    await incrementTodayCalls("u1");
    expect(sets[0].id).toBe("u1_2026-10-13");
    expect(sets[0].opts).toEqual({ merge: true });
    expect(sets[0].data.dailyCallsCompleted).toEqual({ __inc: 1 });
  });

  it("getMonthlyWonRevenue: won·installed 만 담당별 합, lost 제외", async () => {
    wonDocs = [
      { leadStage: "won", assigneeId: "a", quoteSnapshot: { monthlyFee: 39900 } },
      { leadStage: "won", assignedToUserId: "a", planJson: { monthlyTotal: 20000 } },
      { leadStage: "installed", assigneeId: "b", quoteSnapshot: { monthlyFee: 30000 } },
      { leadStage: "lost", assigneeId: "a", quoteSnapshot: { monthlyFee: 99999 } },
    ];
    const m = await getMonthlyWonRevenue();
    expect(m.get("a")).toBe(59900);
    expect(m.get("b")).toBe(30000);
  });

  it("getMonthlyWonRevenue: DEF1 contract-sent·install-scheduled·submitted-to-hq 단계도 계약으로 센다", async () => {
    wonDocs = [
      { leadStage: "contract-sent", assigneeId: "c", quoteSnapshot: { monthlyFee: 15000 } },
      { leadStage: "install-scheduled", assigneeId: "c", quoteSnapshot: { monthlyFee: 25000 } },
      { leadStage: "submitted-to-hq", assigneeId: "c", quoteSnapshot: { monthlyFee: 10000 } },
    ];
    const m = await getMonthlyWonRevenue();
    expect(m.get("c")).toBe(50000);
  });

  it("getTodayCallCounts: 문서 없으면 0", async () => {
    docsByCollection = { agentAttendances: { "x_2026-10-13": { dailyCallsCompleted: 3 } } };
    const m = await getTodayCallCounts(["x", "y"]);
    expect(m.get("x")).toBe(3);
    expect(m.get("y")).toBe(0);
  });
});
