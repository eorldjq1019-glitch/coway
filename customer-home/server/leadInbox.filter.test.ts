import { describe, expect, it, vi, beforeEach } from "vitest";

import { leadSourceChannel } from "./leadAccessHelpers.js";

const mockDocs: any[] = [];
let queryChain: any = null;

const createMockQuery = (docs: any[]) => {
  const q: any = {
    _docs: docs,
    where: vi.fn((field: string, op: string, val: any) => {
      const filtered = q._docs.filter((d: any) => {
        const data = typeof d.data === "function" ? d.data() : d;
        return op === "==" ? data[field] === val : (op === "in" && Array.isArray(val) ? val.includes(data[field]) : true);
      });
      return createMockQuery(filtered);
    }),
    orderBy: vi.fn(() => q),
    startAfter: vi.fn((...args: any[]) => {
      const cursorId = args.length === 1 && typeof args[0] === "object" ? args[0]?.id : (args.length >= 2 ? args[1] : args[0]);
      const idx = q._docs.findIndex((d: any) => d.id === cursorId);
      const remaining = idx >= 0 ? q._docs.slice(idx + 1) : q._docs;
      return createMockQuery(remaining);
    }),
    limit: vi.fn((n: number) => createMockQuery(q._docs.slice(0, n))),
    get: vi.fn(async () => ({ docs: q._docs, size: q._docs.length, empty: q._docs.length === 0 })),
    count: vi.fn(() => ({ get: vi.fn(async () => ({ data: () => ({ count: q._docs.length }) })) })),
  };
  return q;
};

const mockDocRef = {
  get: vi.fn(async () => ({
    exists: true,
    data: () => ({ name: "지원자1", phone: "010-1234-5678" }),
  })),
  set: vi.fn(async () => {}),
  update: vi.fn(async () => {}),
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((name: string) => {
      if (!queryChain) queryChain = createMockQuery(mockDocs);
      return {
        ...queryChain,
        doc: vi.fn(() => mockDocRef),
      };
    }),
    runTransaction: vi.fn(),
    batch: vi.fn(),
  },
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue(undefined),
}));

import { leadInboxRouter } from "./routers/leadInbox.js";
import { partnerAdminRouter } from "./routers/partnerAdmin.js";

describe("leadInboxRouter status/source filter & agentPendingCount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDocs.length = 0;
  });

  it("대리접수 대기 필터(status: agent_pending_confirmation) 적용 시 해당 건만 반환하고 count를 반환한다", async () => {
    const rawData = [
      { id: "lead_1", name: "고객1", status: "agent_pending_confirmation", source: "agent_intake", branchId: "gangnam", updatedAt: new Date("2026-09-06T00:00:00Z") },
      { id: "lead_2", name: "고객2", status: "in_progress", source: "online", branchId: "gangnam", assigneeId: "agent_1", updatedAt: new Date("2026-09-06T00:00:00Z") },
      { id: "lead_3", name: "고객3", status: "agent_pending_confirmation", source: "agent_intake", branchId: "gangnam", updatedAt: new Date("2026-09-06T00:00:00Z") },
    ];

    const mockDocsWrapped = rawData.map((d) => ({
      id: d.id,
      data: () => d,
    }));

    queryChain = createMockQuery(mockDocsWrapped);

    const caller = leadInboxRouter.createCaller({
      user: { openId: "mgr_1", role: "manager", branchId: "gangnam" },
    } as any);

    const result = await caller.list({
      status: "agent_pending_confirmation",
    });

    expect(result.items.length).toBe(2);
    expect(result.items.every((i: any) => i.status === "agent_pending_confirmation")).toBe(true);
    expect(result.agentPendingCount).toBe(2);
  });

  it("partnerAdmin.markPortalLinkSent 호출 시 portalLinkSentAt이 정상 갱신된다", async () => {
    const caller = partnerAdminRouter.createCaller({
      user: { openId: "admin_1", role: "super_admin", email: "admin@coway.test" },
    } as any);

    const res = await caller.markPortalLinkSent({
      consultationId: "lead_1",
      sent: true,
    });

    expect(res.success).toBe(true);
    expect(res.portalLinkSentAt).toBeDefined();
    expect(mockDocRef.set).toHaveBeenCalledWith(
      expect.objectContaining({
        portalLinkSentAt: expect.anything(),
      }),
      { merge: true }
    );
  });

  it("301건 중 마지막 301번째 미배정 건이 서버 필터링(where assignedToUserId == null)을 통해 결과에 포함된다", async () => {
    const rawData: any[] = [];
    for (let i = 1; i <= 300; i++) {
      rawData.push({ id: `lead_${i}`, name: `고객_${i}`, status: "in_progress", assignedToUserId: "agent_assigned", assigneeId: "agent_assigned", branchId: "gangnam", updatedAt: new Date(Date.now() - i * 1000) });
    }
    rawData.push({ id: "lead_301_unassigned", name: "미배정고객_301", status: "new", assignedToUserId: null, assigneeId: null, branchId: "gangnam", updatedAt: new Date(Date.now() - 301000) });

    const mockDocsWrapped = rawData.map((d) => ({
      id: d.id,
      data: () => d,
    }));

    queryChain = createMockQuery(mockDocsWrapped);

    const caller = leadInboxRouter.createCaller({
      user: { openId: "mgr_1", role: "manager", branchId: "gangnam" },
    } as any);

    const result = await caller.list({
      status: "unassigned",
    });

    expect(result.items.length).toBe(1);
    expect(result.items[0].id).toBe("lead_301_unassigned");
  });

  it("출처(source) 필터: 문자열 'agent' 매칭", async () => {
    const rawData = [
      { id: "lead_str_agent", name: "상담1", source: "agent", branchId: "gangnam", updatedAt: new Date("2026-09-06T00:00:00Z") },
      { id: "lead_str_other", name: "상담2", source: "online", branchId: "gangnam", updatedAt: new Date("2026-09-06T00:00:00Z") },
    ];
    queryChain = createMockQuery(rawData.map((d) => ({ id: d.id, data: () => d })));
    const caller = leadInboxRouter.createCaller({
      user: { openId: "mgr_1", role: "manager", branchId: "gangnam" },
    } as any);
    const result = await caller.list({ source: "agent" });
    expect(result.items.length).toBe(1);
    expect(result.items[0].id).toBe("lead_str_agent");
    expect(result.items[0].source).toBe("agent");
    expect(leadSourceChannel("agent")).toBe("agent");
  });

  it("출처(source) 필터: 객체 {channel:'promo'} 가 input.source='promo' 에 매칭", async () => {
    const rawData = [
      { id: "lead_obj_promo", name: "프로모", source: { channel: "promo" }, branchId: "gangnam", updatedAt: new Date("2026-09-06T00:00:00Z") },
      { id: "lead_obj_other", name: "기타", source: { channel: "direct" }, branchId: "gangnam", updatedAt: new Date("2026-09-06T00:00:00Z") },
    ];
    queryChain = createMockQuery(rawData.map((d) => ({ id: d.id, data: () => d })));
    const caller = leadInboxRouter.createCaller({
      user: { openId: "mgr_1", role: "manager", branchId: "gangnam" },
    } as any);
    const result = await caller.list({ source: "promo" });
    expect(result.items.length).toBe(1);
    expect(result.items[0].id).toBe("lead_obj_promo");
    expect(result.items[0].source).toEqual({ channel: "promo" });
    expect(leadSourceChannel({ channel: "promo" })).toBe("promo");
  });

  it("출처(source) 필터: 객체 {cta:'form'} -> 'home_form' 매칭", async () => {
    const rawData = [
      { id: "lead_obj_form", name: "홈폼", source: { cta: "form" }, branchId: "gangnam", updatedAt: new Date("2026-09-06T00:00:00Z") },
      { id: "lead_obj_call", name: "전화", source: { cta: "call" }, branchId: "gangnam", updatedAt: new Date("2026-09-06T00:00:00Z") },
    ];
    queryChain = createMockQuery(rawData.map((d) => ({ id: d.id, data: () => d })));
    const caller = leadInboxRouter.createCaller({
      user: { openId: "mgr_1", role: "manager", branchId: "gangnam" },
    } as any);
    const result = await caller.list({ source: "home_form" });
    expect(result.items.length).toBe(1);
    expect(result.items[0].id).toBe("lead_obj_form");
    expect(result.items[0].source).toEqual({ cta: "form" });
    expect(leadSourceChannel({ cta: "form" })).toBe("home_form");
  });
});
