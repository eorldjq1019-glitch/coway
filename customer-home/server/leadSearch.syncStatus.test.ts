import { describe, it, expect, vi } from "vitest";

let mode: "ok" | "fail" = "ok";

vi.mock("./_core/trpc.js", async () => {
  const { initTRPC } = await import("@trpc/server");
  const t = initTRPC.context<any>().create();
  return { router: t.router, agentProcedure: t.procedure, managerProcedure: t.procedure, developerProcedure: t.procedure };
});
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => {
      const q: any = {
        doc: () => ({ get: async () => { if (mode === "fail") throw new Error("boom"); return { exists: false, data: () => null }; } }),
        orderBy: () => q,
        limit: () => q,
        get: async () => {
          if (mode === "fail") throw new Error("boom");
          return { docs: Array.from({ length: 5 }, (_, i) => ({ id: `f${i}`, data: () => ({ stage: "s", message: "실제 원인", attempts: 2, createdAt: { toDate: () => new Date("2026-10-13T00:00:00Z") } }) })) };
        },
        count: () => ({ get: async () => { if (mode === "fail") throw new Error("boom"); return { data: () => ({ count: 7 }) }; } }),
      };
      return q;
    },
  },
}));

describe("leadSearch.systemStatus 동기화 실패", () => {
  it("실제 개수 7, reason 은 message", async () => {
    mode = "ok";
    const { leadSearchRouter } = await import("./routers/leadSearch.js");
    const res: any = await leadSearchRouter.createCaller({} as any).systemStatus();
    expect(res.syncFailuresCount).toBe(7);
    expect(res.recentSyncFailures[0].reason).toBe("실제 원인");
    expect(res.recentSyncFailures[0].retryCount).toBe(2);
  });

  it("조회 실패면 statusError, 개수 null", async () => {
    mode = "fail";
    const { leadSearchRouter } = await import("./routers/leadSearch.js");
    const res: any = await leadSearchRouter.createCaller({} as any).systemStatus();
    expect(res.statusError).toBe(true);
    expect(res.syncFailuresCount).toBeNull();
  });
});
