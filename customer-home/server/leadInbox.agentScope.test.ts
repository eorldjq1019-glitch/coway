import { describe, expect, it, vi, beforeEach } from "vitest";
import { Timestamp, FieldPath } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";

const mockDocs: any[] = [];
let queryDocs: any[] = [];

const createMockQuery = (docs: any[]) => {
  let currentDocs = [...docs];
  const q: any = {
    _docs: currentDocs,
    where: vi.fn((field: any, op: string, val: any) => {
      const filtered = currentDocs.filter((d: any) => {
        const data = typeof d.data === "function" ? d.data() : d;
        if (op === "==") {
          if (field === "branchId") return data.branchId === val;
          if (field === "status") return data.status === val;
          if (field === "assignedToUserId") return (data.assignedToUserId ?? null) === val;
          if (field === "assigneeId") return (data.assigneeId ?? null) === val;
          return data[field] === val;
        }
        if (op === "in" && Array.isArray(val)) {
          return val.includes(data[field]);
        }
        return true;
      });
      return createMockQuery(filtered);
    }),
    orderBy: vi.fn(() => q),
    startAfter: vi.fn((...args: any[]) => {
      const cursorId = args.length === 1 && typeof args[0] === "object" ? args[0]?.id : (args.length >= 2 ? args[1] : args[0]);
      const idx = currentDocs.findIndex((d: any) => d.id === cursorId);
      const remaining = idx >= 0 ? currentDocs.slice(idx + 1) : currentDocs;
      return createMockQuery(remaining);
    }),
    limit: vi.fn((n: number) => createMockQuery(currentDocs.slice(0, n))),
    get: vi.fn(async () => ({
      docs: currentDocs,
      size: currentDocs.length,
      empty: currentDocs.length === 0,
    })),
    count: vi.fn(() => ({
      get: vi.fn(async () => ({
        data: () => ({ count: currentDocs.length }),
      })),
    })),
  };
  return q;
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => createMockQuery(queryDocs)),
    runTransaction: vi.fn(),
    batch: vi.fn(),
  },
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue(undefined),
}));

const mkLead = (id: string, ms: number, overrides: Record<string, any> = {}) => ({
  id,
  data: () => ({
    name: `고객_${id}`,
    phone: "010-1234-5678",
    updatedAt: Timestamp.fromMillis(ms),
    branchId: "b1",
    assigneeId: null,
    assignedToUserId: null,
    status: "new",
    ...overrides,
  }),
});

describe("leadInbox.agentScope & list 페이징 (PL-W1D)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryDocs = [];
  });

  it("상담원 권한 격리: 지점에 미배정 2 + 본인 2 + 동료 3 -> 상담원 list 결과 4건(동료 배정 0), manager list 결과 7건", async () => {
    const { leadInboxRouter } = await import("./routers/leadInbox.js");

    const now = 1729600000000;
    queryDocs = [
      // 미배정 2건 (하나는 대리접수 대기)
      mkLead("unassigned-1", now - 1000, { status: "new", branchId: "b1" }),
      mkLead("unassigned-2", now - 2000, { status: "agent_pending_confirmation", branchId: "b1" }),
      // 본인 배정 2건 (하나는 대리접수 대기)
      mkLead("my-1", now - 3000, { assigneeId: "agent-me", assignedToUserId: "agent-me", status: "consulting", branchId: "b1" }),
      mkLead("my-2", now - 4000, { assigneeId: "agent-me", assignedToUserId: "agent-me", status: "agent_pending_confirmation", branchId: "b1" }),
      // 동료 배정 3건 (하나는 대리접수 대기)
      mkLead("other-1", now - 5000, { assigneeId: "agent-other", assignedToUserId: "agent-other", status: "consulting", branchId: "b1" }),
      mkLead("other-2", now - 6000, { assigneeId: "agent-other", assignedToUserId: "agent-other", status: "consulting", branchId: "b1" }),
      mkLead("other-3", now - 7000, { assigneeId: "agent-other", assignedToUserId: "agent-other", status: "agent_pending_confirmation", branchId: "b1" }),
    ];

    const agentCaller = leadInboxRouter.createCaller({
      user: { openId: "agent-me", role: "agent", branchId: "b1" },
    } as any);

    // 상담원으로 list({}) 호출
    const agentRes1 = await agentCaller.list({});
    expect(agentRes1.items.length).toBe(4);
    const agentIds1 = agentRes1.items.map((i) => i.id);
    expect(agentIds1).toContain("unassigned-1");
    expect(agentIds1).toContain("unassigned-2");
    expect(agentIds1).toContain("my-1");
    expect(agentIds1).toContain("my-2");
    expect(agentIds1).not.toContain("other-1");
    expect(agentIds1).not.toContain("other-2");
    expect(agentIds1).not.toContain("other-3");

    // 상담원으로 list({ scope: 'branch' }) 호출
    const agentRes2 = await agentCaller.list({ scope: "branch" });
    expect(agentRes2.items.length).toBe(4);

    // agentPendingCount 검증: 동료 대기(other-3) 미포함, 미배정 대기(unassigned-2) 1 + 본인 대기(my-2) 1 = 2
    expect(agentRes1.agentPendingCount).toBe(2);

    // manager로 같은 호출 -> 7건 모두 조회
    const managerCaller = leadInboxRouter.createCaller({
      user: { openId: "manager-1", role: "manager", branchId: "b1" },
    } as any);
    const managerRes = await managerCaller.list({ scope: "branch" });
    expect(managerRes.items.length).toBe(7);
  });

  it("agentPendingCount: 대기 건이 101번째 이후에 있거나 source 필터가 걸려도 접근 가능한 전체 대기 건수 유지", async () => {
    const { leadInboxRouter } = await import("./routers/leadInbox.js");

    const now = 1729600000000;
    // 120개 문서 생성, 대기 건은 115번째(index 114)에 배치
    queryDocs = Array.from({ length: 120 }, (_, i) => {
      const isPending = i === 114;
      return mkLead(`lead-${i}`, now - i * 1000, {
        status: isPending ? "agent_pending_confirmation" : "new",
        source: "direct",
        branchId: "b1",
      });
    });

    const agentCaller = leadInboxRouter.createCaller({
      user: { openId: "agent-me", role: "agent", branchId: "b1" },
    } as any);

    // source='partner' 필터 (결과 0건이어도 agentPendingCount는 1이어야 함)
    const res = await agentCaller.list({ source: "partner" });
    expect(res.items.length).toBe(0);
    expect(res.agentPendingCount).toBe(1);
  });

  it("입력 검증: cursor / pageSize 유효하지 않은 입력 시 BAD_REQUEST 에러", async () => {
    const { leadInboxRouter } = await import("./routers/leadInbox.js");
    const caller = leadInboxRouter.createCaller({
      user: { openId: "agent-me", role: "agent", branchId: "b1" },
    } as any);

    // cursor.updatedAt invalid
    await expect(caller.list({ cursor: { updatedAt: "x", id: "lead-1" } })).rejects.toThrow();

    // cursor.id whitespace only
    await expect(caller.list({ cursor: { updatedAt: "2026-10-22T10:00:00.000Z", id: " " } })).rejects.toThrow();

    // pageSize float
    await expect(caller.list({ pageSize: 1.5 })).rejects.toThrow();

    // pageSize 0
    await expect(caller.list({ pageSize: 0 })).rejects.toThrow();

    // pageSize 101
    await expect(caller.list({ pageSize: 101 })).rejects.toThrow();
  });

  it("대량 페이징: 450건 시드에서 첫 호출 100건 + hasMore, 커서로 끝까지 받은 합계 450건, 중복 0건", async () => {
    const { leadInboxRouter } = await import("./routers/leadInbox.js");
    const now = 1729600000000;
    queryDocs = Array.from({ length: 450 }, (_, i) =>
      mkLead(`bulk-${i}`, now - i * 1000, { branchId: "b1" })
    );

    const caller = leadInboxRouter.createCaller({
      user: { openId: "manager-1", role: "manager", branchId: "b1" },
    } as any);

    const page1 = await caller.list({ pageSize: 100 });
    expect(page1.items.length).toBe(100);
    expect(page1.hasMore).toBe(true);
    expect(page1.nextCursor).toBeDefined();

    const received: any[] = [...page1.items];
    let cursor = page1.nextCursor;
    let hasMore = page1.hasMore;

    while (hasMore && cursor) {
      const nextRes = await caller.list({ cursor, pageSize: 100 });
      received.push(...nextRes.items);
      cursor = nextRes.nextCursor;
      hasMore = nextRes.hasMore;
    }

    expect(received.length).toBe(450);
    const uniqueIds = new Set(received.map((i) => i.id));
    expect(uniqueIds.size).toBe(450);
  });
});
