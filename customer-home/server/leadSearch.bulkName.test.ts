import { describe, it, expect, vi, beforeEach } from "vitest";

const { txUpdate, getUser } = vi.hoisted(() => ({ txUpdate: vi.fn(), getUser: vi.fn() }));

vi.mock("./db/admin.users.js", () => ({ getUserByOpenId: getUser }));
vi.mock("./leadAccessHelpers.js", () => ({
  assertLeadAccessById: vi.fn(async () => undefined),
  checkLeadAccess: vi.fn(() => true),
  resolveBranchScope: vi.fn(() => ({ kind: "all" })),
  toLeadListItem: vi.fn((l: any) => l),
}));
vi.mock("./db.js", () => ({ createAuditLog: vi.fn(async () => "audit"), getUserByOpenId: getUser }));
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: () => ({ doc: (id: string) => ({ id }) }),
    runTransaction: async (fn: (tx: any) => Promise<unknown>) =>
      fn({
        getAll: async (...refs: any[]) => refs.map((r) => ({ exists: true, id: r.id, data: () => ({ status: "new" }) })),
        update: txUpdate,
      }),
  },
}));
vi.mock("./_core/trpc.js", async () => {
  const { initTRPC } = await import("@trpc/server");
  const t = initTRPC.context<any>().create();
  return { router: t.router, agentProcedure: t.procedure, managerProcedure: t.procedure, developerProcedure: t.procedure };
});

import { leadSearchRouter } from "./routers/leadSearch.js";

const caller = () => leadSearchRouter.createCaller({ user: { openId: "mgr-1", role: "manager" } } as any);

describe("leadSearch.bulkUpdate 담당 변경", () => {
  beforeEach(() => { txUpdate.mockClear(); getUser.mockReset(); });

  it("존재하는 담당 → assigneeId·assigneeName·assignedToUserId 함께 기록", async () => {
    getUser.mockResolvedValue({ openId: "agent-1", name: "김상담" });
    await caller().bulkUpdate({ ids: ["a"], assigneeId: "agent-1" });
    expect(txUpdate).toHaveBeenCalledTimes(1);
    expect(txUpdate.mock.calls[0]?.[1]).toMatchObject({ assigneeId: "agent-1", assigneeName: "김상담", assignedToUserId: "agent-1" });
  });

  it("없는 담당 → BAD_REQUEST, 쓰기 0회", async () => {
    getUser.mockResolvedValue(undefined);
    await expect(caller().bulkUpdate({ ids: ["a"], assigneeId: "ghost" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(txUpdate).not.toHaveBeenCalled();
  });
});
