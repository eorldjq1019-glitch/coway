import { describe, it, expect, vi, beforeEach } from "vitest";

const calls: { wheres: any[][]; orderBy: number; docs: any[] }[] = [];
const dataByField: Record<string, any[]> = {};
let branchDocs: any[] = [];

vi.mock("./_core/trpc.js", async () => {
  const { initTRPC } = await import("@trpc/server");
  const t = initTRPC.context<any>().create();
  return { router: t.router, firebaseAgentProcedure: t.procedure, agentProcedure: t.procedure, managerProcedure: t.procedure };
});
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: () => {
      const rec = { wheres: [] as any[][], orderBy: 0, docs: [] as any[] };
      calls.push(rec);
      const q: any = {
        where: (...a: any[]) => { rec.wheres.push(a); return q; },
        orderBy: () => { rec.orderBy++; return q; },
        startAfter: () => q,
        count: () => ({ get: async () => ({ data: () => ({ count: 0 }) }) }),
        limit: () => q,
        get: async () => {
          const f = rec.wheres.find((w) => w[0] === "assigneeId" || w[0] === "assignedToUserId");
          return { docs: f ? (dataByField[f[0]] ?? []) : branchDocs };
        },
      };
      return q;
    },
  },
}));

const mk = (id: string, ms: number, extra: any = {}) => ({ id, data: () => ({ updatedAt: { toMillis: () => ms }, ...extra }) });

describe("leadInbox.list scope my — 직접 조회", () => {
  beforeEach(() => { calls.length = 0; dataByField.assigneeId = []; dataByField.assignedToUserId = []; branchDocs = []; });

  it("내 건 질의는 orderBy 1회, 최근 300건 밖 건도 반환, 중복은 1건", async () => {
    const { leadInboxRouter } = await import("./routers/leadInbox.js");
    dataByField.assigneeId = [mk("old", 1), mk("dup", 5)];
    dataByField.assignedToUserId = [mk("legacy", 2), mk("dup", 5)];
    const caller = leadInboxRouter.createCaller({ user: { openId: "me", role: "agent", branchId: "b1" } } as any);
    const res: any = await caller.list({ scope: "my" });
    const ids = (res.items ?? res).map((r: any) => r.id);
    expect(ids.sort()).toEqual(["dup", "legacy", "old"]);
    expect(calls.filter((c) => c.orderBy === 1).length).toBe(2); // 내 담당 목록 질의 2개만 정렬, 건수 질의는 정렬 없음
  });

  it("scope branch 는 기존 경로(orderBy updatedAt)", async () => {
    const { leadInboxRouter } = await import("./routers/leadInbox.js");
    const caller = leadInboxRouter.createCaller({ user: { openId: "me", role: "agent", branchId: "b1" } } as any);
    await caller.list({ scope: "branch" });
    expect(calls.some((c) => c.orderBy >= 1)).toBe(true);
  });
});
