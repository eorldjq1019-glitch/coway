import { describe, it, expect, vi, beforeEach } from "vitest";
import { leadJunkRouter } from "./routers/leadJunk.js";

let mockDb: Record<string, any> = {};
let mockAuditThrow = false;
const mockPurgeCalls: any[] = [];
const mockAuditCalls: any[] = [];
const mockUpdateCalls: Record<string, any[]> = {};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn((id: string) => ({
        id,
        get: vi.fn(async () => ({
          id,
          exists: id in mockDb,
          data: () => mockDb[id],
        })),
        create: vi.fn(async (docData: any) => {
          if (mockAuditThrow) throw new Error("Simulated Audit Crash");
          if (id in mockDb) {
            const err: any = new Error("ALREADY_EXISTS");
            err.code = "ALREADY_EXISTS";
            throw err;
          }
          mockDb[id] = docData;
          mockAuditCalls.push({ id, ...docData });
        }),
        update: vi.fn(async (patch: any) => {
          if (!mockUpdateCalls[id]) mockUpdateCalls[id] = [];
          mockUpdateCalls[id].push(patch);
          if (mockDb[id]) Object.assign(mockDb[id], patch);
        }),
      })),
    })),
  },
}));

vi.mock("./db/retention.js", () => ({
  isContractLead: vi.fn((data: any) => !data ? false : Boolean(
    data.status === "installed" || data.status === "completed" || data.leadStage === "installed" ||
    (typeof data.contractNumber === "string" && data.contractNumber.trim() !== "") ||
    (typeof data.contractNumber === "number" && !isNaN(data.contractNumber)) || data.isContract === true
  )),
  purgeLeadImmediately: vi.fn(async (id: string, opts: any) => {
    mockPurgeCalls.push({ id, opts });
    if (mockDb[id]?.throwOnPurge) throw new Error("Simulated Firestore Purge Crash");
    if (mockDb[id]) {
      mockDb[id].isPurged = true;
      mockDb[id].purgedReason = `고객 정보 삭제 요청에 따른 즉시 파기 (${opts?.reason})`;
    }
    return { maskedName: "***" };
  }),
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn(async (payload: any) => {
    mockAuditCalls.push(payload);
    return "audit-id";
  }),
}));

describe("DEL1: leadJunk.remove tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPurgeCalls.length = 0;
    mockAuditCalls.length = 0;
    Object.keys(mockUpdateCalls).forEach((k) => delete mockUpdateCalls[k]);
    mockDb = {};
    mockAuditThrow = false;
  });

  const agentCtx = { user: { openId: "agent-1", role: "agent", email: "agent@test.com" } } as any;
  const managerCtx = { user: { openId: "mgr-1", role: "manager", email: "mgr@test.com" } } as any;
  const presidentCtx = { user: { openId: "pres-1", role: "president", email: "pres@test.com" } } as any;
  const superAdminCtx = { user: { openId: "dev-1", role: "super_admin", email: "dev@test.com" } } as any;

  it("① agent·manager·president 호출 → FORBIDDEN 이고 purge 호출 0회·감사 0회", async () => {
    mockDb["lead-1"] = { id: "lead-1", status: "new" };

    const callers = [
      leadJunkRouter.createCaller(agentCtx),
      leadJunkRouter.createCaller(managerCtx),
      leadJunkRouter.createCaller(presidentCtx),
    ];

    for (const caller of callers) {
      await expect(caller.remove({ ids: ["lead-1"], reason: "test" })).rejects.toThrow();
    }
    expect(mockPurgeCalls).toHaveLength(0);
    expect(mockAuditCalls).toHaveLength(0);
  });

  it("② super_admin + 계약 건 → contract_kept, purge 0회", async () => {
    mockDb["contract-1"] = { id: "contract-1", status: "completed", contractNumber: "CW-2026-001" };
    const caller = leadJunkRouter.createCaller(superAdminCtx);

    const res = await caller.remove({ ids: ["contract-1"], reason: "test" });
    expect(res.kept).toBe(1);
    expect(res.removed).toBe(0);
    expect(res.results).toEqual([{ id: "contract-1", result: "contract_kept" }]);
    expect(mockPurgeCalls).toHaveLength(0);
  });

  it("③ 일반 건 → removed, purge 1회·감사 1회(reason·memo)", async () => {
    mockDb["normal-1"] = { id: "normal-1", name: "홍길동", status: "new" };
    const caller = leadJunkRouter.createCaller(superAdminCtx);

    const res = await caller.remove({ ids: ["normal-1"], reason: "spam", memo: "스팸 접수 확인" });
    expect(res.removed).toBe(1);
    expect(res.results).toEqual([{ id: "normal-1", result: "removed" }]);
    expect(mockPurgeCalls).toHaveLength(1);
    expect(mockPurgeCalls[0]).toEqual({ id: "normal-1", opts: { reason: "junk_spam", actorId: "dev-1" } });
    expect(mockAuditCalls).toHaveLength(1);
    expect(mockAuditCalls[0].action).toBe("lead.remove_junk");
    expect(mockAuditCalls[0].entityId).toBe("normal-1");
    expect(mockAuditCalls[0].afterJson).toEqual({ reason: "spam", memo: "스팸 접수 확인" });
    expect(mockUpdateCalls["normal-1"]).toContainEqual({ junkReason: "spam" });
  });

  it("④ 이미 파기 → already, 감사 0회", async () => {
    mockDb["purged-1"] = { id: "purged-1", isPurged: true, status: "deleted" };
    const caller = leadJunkRouter.createCaller(superAdminCtx);

    const res = await caller.remove({ ids: ["purged-1"], reason: "duplicate" });
    expect(res.results).toEqual([{ id: "purged-1", result: "already" }]);
    expect(res.removed).toBe(0);
    expect(mockPurgeCalls).toHaveLength(0);
    expect(mockAuditCalls).toHaveLength(0);
  });

  it("⑤ ids 51개 → BAD_REQUEST", async () => {
    const caller = leadJunkRouter.createCaller(superAdminCtx);
    const ids51 = Array.from({ length: 51 }, (_, i) => `lead-${i}`);
    await expect(caller.remove({ ids: ids51, reason: "test" })).rejects.toThrow();
  });

  it("⑥ 3건 중 1건 purge 예외 → 나머지 2건 removed, 응답에 예외 원문 없음", async () => {
    mockDb["doc-1"] = { id: "doc-1", status: "new" };
    mockDb["doc-2"] = { id: "doc-2", status: "new", throwOnPurge: true };
    mockDb["doc-3"] = { id: "doc-3", status: "new" };
    const caller = leadJunkRouter.createCaller(superAdminCtx);

    const res = await caller.remove({ ids: ["doc-1", "doc-2", "doc-3"], reason: "test" });
    expect(res.removed).toBe(2);
    expect(res.failed).toBe(1);
    expect(res.results).toEqual([
      { id: "doc-1", result: "removed" },
      { id: "doc-2", result: "error" },
      { id: "doc-3", result: "removed" },
    ]);
    const jsonStr = JSON.stringify(res);
    expect(jsonStr).not.toContain("Simulated Firestore Purge Crash");
  });

  it("⑦ 같은 id 두 번 → 한 번만 처리", async () => {
    mockDb["dup-1"] = { id: "dup-1", status: "new" };
    const caller = leadJunkRouter.createCaller(superAdminCtx);

    const res = await caller.remove({ ids: ["dup-1", "dup-1"], reason: "test" });
    expect(res.results).toHaveLength(1);
    expect(res.removed).toBe(1);
    expect(mockPurgeCalls.filter((c) => c.id === "dup-1")).toHaveLength(1);
  });

  it("⑧ purge 성공 후 감사 생성 예외 → 응답 error, 같은 id 재시도 → removed 이고 감사 정확히 1회(멱등 키)", async () => {
    mockDb["fail-audit-1"] = { id: "fail-audit-1", name: "감사실패고객", status: "new" };
    const caller = leadJunkRouter.createCaller(superAdminCtx);

    mockAuditThrow = true;
    const res1 = await caller.remove({ ids: ["fail-audit-1"], reason: "test" });
    expect(res1.failed).toBe(1);
    expect(res1.results).toEqual([{ id: "fail-audit-1", result: "error" }]);
    expect(mockDb["fail-audit-1"].isPurged).toBe(true);
    expect(mockAuditCalls).toHaveLength(0);

    mockAuditThrow = false;
    const res2 = await caller.remove({ ids: ["fail-audit-1"], reason: "test" });
    expect(res2.removed).toBe(1);
    expect(res2.results).toEqual([{ id: "fail-audit-1", result: "removed" }]);
    expect(mockAuditCalls).toHaveLength(1);
    expect(mockAuditCalls[0].id).toBe("fail-audit-1_junk_remove");
  });

  it("⑨ 고객이 아닌 이유로 이미 파기된 건(purgedReason 에 junk_ 없음) 재시도 → already·감사 0회", async () => {
    mockDb["non-junk-purged"] = {
      id: "non-junk-purged", isPurged: true, status: "deleted",
      purgedReason: "고객 정보 삭제 요청에 따른 즉시 파기 (customer_deletion_request)",
    };
    const caller = leadJunkRouter.createCaller(superAdminCtx);

    const res = await caller.remove({ ids: ["non-junk-purged"], reason: "test" });
    expect(res.results).toEqual([{ id: "non-junk-purged", result: "already" }]);
    expect(mockPurgeCalls).toHaveLength(0);
    expect(mockAuditCalls).toHaveLength(0);
  });
});
