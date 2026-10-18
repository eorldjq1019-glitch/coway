import { describe, it, expect, vi, beforeEach } from "vitest";

const { txUpdate, mockAuditLog, getUser, mockDocs } = vi.hoisted(() => ({
  txUpdate: vi.fn(),
  mockAuditLog: vi.fn(async () => "audit-id"),
  getUser: vi.fn(),
  mockDocs: new Map<string, any>(),
}));

vi.mock("./db/admin.users.js", () => ({ getUserByOpenId: getUser }));
vi.mock("./leadAccessHelpers.js", () => ({
  assertLeadAccessById: vi.fn(async () => undefined),
  checkLeadAccess: vi.fn(() => true),
  resolveBranchScope: vi.fn(() => ({ kind: "all" })),
  toLeadListItem: vi.fn((l: any) => l),
}));
vi.mock("./db.js", () => ({ createAuditLog: mockAuditLog, getUserByOpenId: getUser }));
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: () => ({ doc: (id: string) => ({ id }) }),
    runTransaction: async (fn: (tx: any) => Promise<unknown>) =>
      fn({
        getAll: async (...refs: any[]) =>
          refs.map((r) => {
            const data = mockDocs.get(r.id) ?? { leadStage: "new" };
            return { exists: true, id: r.id, data: () => data };
          }),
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

const caller = () => leadSearchRouter.createCaller({ user: { openId: "mgr-1", email: "mgr@coway.test", role: "manager" } } as any);

describe("leadSearch.bulkUpdate 진행 단계(leadStage) 일괄 변경 (FX-U2)", () => {
  beforeEach(() => {
    txUpdate.mockClear();
    mockAuditLog.mockClear();
    getUser.mockReset();
    mockDocs.clear();
  });

  it("1. consulting 2건 -> quote_sent: leadStage 갱신, status 필드 제외, lead.stage_change 감사 2회", async () => {
    mockDocs.set("lead-1", { leadStage: "consulting" });
    mockDocs.set("lead-2", { leadStage: "consulting" });

    const res = await caller().bulkUpdate({ ids: ["lead-1", "lead-2"], status: "quote_sent" });

    expect(res.success).toBe(true);
    expect(res.updatedCount).toBe(2);
    expect(txUpdate).toHaveBeenCalledTimes(2);

    for (const call of txUpdate.mock.calls) {
      expect(call[1]).toMatchObject({
        leadStage: "quote_sent",
        lastActivityAt: expect.any(Date),
      });
      expect("status" in call[1]).toBe(false);
    }

    const stageAuditCalls = mockAuditLog.mock.calls.filter((c) => c[0]?.action === "lead.stage_change");
    expect(stageAuditCalls.length).toBe(2);
    expect(stageAuditCalls[0][0]).toMatchObject({
      action: "lead.stage_change",
      entityType: "consultation",
      entityId: "lead-1",
      beforeJson: { stage: "consulting" },
      afterJson: { stage: "quote_sent", bulk: true },
      actorId: "mgr-1",
      actorEmail: "mgr@coway.test",
    });
    expect(stageAuditCalls[1][0]).toMatchObject({
      action: "lead.stage_change",
      entityType: "consultation",
      entityId: "lead-2",
      beforeJson: { stage: "consulting" },
      afterJson: { stage: "quote_sent", bulk: true },
    });
  });

  it("2. won 변경 -> wonAt 및 lastActivityAt 포함", async () => {
    mockDocs.set("lead-won", { leadStage: "consulting" });

    const res = await caller().bulkUpdate({ ids: ["lead-won"], status: "won" });

    expect(res.success).toBe(true);
    expect(txUpdate).toHaveBeenCalledTimes(1);
    expect(txUpdate.mock.calls[0][1]).toMatchObject({
      leadStage: "won",
      wonAt: expect.any(Date),
      lastActivityAt: expect.any(Date),
    });
  });

  it("3. 허용 안 되는 전이(new -> won) -> CONFLICT 발생 및 update 0회", async () => {
    mockDocs.set("lead-invalid", { leadStage: "new" });

    await expect(caller().bulkUpdate({ ids: ["lead-invalid"], status: "won" })).rejects.toMatchObject({
      code: "CONFLICT",
      message: "'new'에서 'won'(으)로 바꿀 수 없는 상담이 있습니다",
    });

    expect(txUpdate).not.toHaveBeenCalled();
  });

  it("4. status 없이 담당자만 변경 -> leadStage, lastActivityAt, wonAt 미변경", async () => {
    getUser.mockResolvedValue({ openId: "agent-1", name: "김상담" });
    mockDocs.set("lead-assignee-only", { leadStage: "consulting" });

    const res = await caller().bulkUpdate({ ids: ["lead-assignee-only"], assigneeId: "agent-1" });

    expect(res.success).toBe(true);
    expect(txUpdate).toHaveBeenCalledTimes(1);
    const patch = txUpdate.mock.calls[0][1];
    expect(patch).toMatchObject({
      assigneeId: "agent-1",
      assigneeName: "김상담",
      assignedToUserId: "agent-1",
    });
    expect("leadStage" in patch).toBe(false);
    expect("wonAt" in patch).toBe(false);
    expect("lastActivityAt" in patch).toBe(false);
    expect("status" in patch).toBe(false);
  });

  it("5. status 'contacted'(진행 단계 아님) -> status 필드에 쓰고 leadStage는 안 건드림", async () => {
    mockDocs.set("lead-contacted", { status: "new", leadStage: "consulting" });

    const res = await caller().bulkUpdate({ ids: ["lead-contacted"], status: "contacted" });

    expect(res.success).toBe(true);
    expect(txUpdate).toHaveBeenCalledTimes(1);
    const patch = txUpdate.mock.calls[0][1];
    expect(patch.status).toBe("contacted");
    expect("leadStage" in patch).toBe(false);
    expect("wonAt" in patch).toBe(false);

    const stageAuditCalls = mockAuditLog.mock.calls.filter((c) => c[0]?.action === "lead.stage_change");
    expect(stageAuditCalls.length).toBe(0);

    const bulkAuditCalls = mockAuditLog.mock.calls.filter((c) => c[0]?.action === "consultation.bulk_update");
    expect(bulkAuditCalls.length).toBe(1);
  });
});

