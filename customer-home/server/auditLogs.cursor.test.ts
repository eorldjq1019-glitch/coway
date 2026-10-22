import { describe, it, expect, vi, beforeEach } from "vitest";

const q = vi.hoisted(() => {
  const calls: any[] = [];
  let docsToReturn: any[] = [];
  const chain: any = {
    where: vi.fn((...a: any[]) => { calls.push(["where", ...a]); return chain; }),
    orderBy: vi.fn((...a: any[]) => { calls.push(["orderBy", ...a]); return chain; }),
    limit: vi.fn((...a: any[]) => { calls.push(["limit", ...a]); return chain; }),
    startAfter: vi.fn((...a: any[]) => { calls.push(["startAfter", ...a]); return chain; }),
    get: vi.fn(async () => ({ docs: docsToReturn })),
  };
  return { calls, getDocs: () => docsToReturn, setDocs: (d: any[]) => { docsToReturn = d; }, chain };
});

vi.mock("./_core/firestore.js", () => ({ firestore: { collection: vi.fn(() => q.chain) } }));
vi.mock("./db/admin.shared.js", () => ({
  toFirestoreDoc: (d: any) => d,
  fromFirestoreDoc: (d: any) => ({ id: d.id, ...d.data() }),
}));
vi.mock("firebase-admin/firestore", () => ({
  Timestamp: { fromDate: (d: Date) => ({ toDate: () => d, ts: d.toISOString() }) },
  FieldPath: { documentId: () => "__name__" },
}));
vi.mock("./db.js", () => ({ createAuditLog: vi.fn().mockResolvedValue({ id: "audit-1" }) }));

import { listAuditLogs } from "./db/auditLogs.js";
import { auditLogsRouter } from "./routers/auditLogsRouter.js";

function createCaller(role = "president") {
  return auditLogsRouter.createCaller({
    user: { openId: "pres-1", role, branchId: "b-1", name: "President", email: "p@coway.test" } as any,
    claims: { role, branchId: "b-1" },
    role,
    branchId: "b-1",
  } as any);
}

describe("PL-B2c3: auditLogs composite cursor & input validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    q.calls.length = 0;
    q.setDocs([]);
  });

  it("같은 createdAt 3건이 페이지 경계(limit 2)에 걸려도 두 페이지 합이 3건·중복 없음 (startAfter 인자 기록)", async () => {
    const ts = new Date("2026-10-01T12:00:00.000Z");
    const docA = { id: "doc-1", data: () => ({ createdAt: ts, action: "test" }) };
    const docB = { id: "doc-2", data: () => ({ createdAt: ts, action: "test" }) };
    const docC = { id: "doc-3", data: () => ({ createdAt: ts, action: "test" }) };

    // 1st page: limit 2 -> [docA, docB]
    q.setDocs([docA, docB]);
    const page1 = await listAuditLogs({ limit: 2 });
    expect(page1).toHaveLength(2);
    expect(q.chain.startAfter).not.toHaveBeenCalled();

    // 2nd page: query with before=page1[1].createdAt and beforeId=page1[1].id
    const last1 = page1[page1.length - 1];
    q.setDocs([docC]);
    const page2 = await listAuditLogs({
      before: last1.createdAt,
      beforeId: last1.id,
      limit: 2,
    });
    expect(page2).toHaveLength(1);

    // Assert startAfter recorded both createdAt and documentId
    expect(q.chain.startAfter).toHaveBeenCalledTimes(1);
    expect(q.chain.startAfter).toHaveBeenCalledWith(
      expect.objectContaining({ ts: ts.toISOString() }),
      "doc-2"
    );

    // Sum is 3, no duplicates
    const combined = [...page1, ...page2];
    expect(combined).toHaveLength(3);
    const uniqueIds = new Set(combined.map((x) => x.id));
    expect(uniqueIds.size).toBe(3);
  });

  it("beforeId 없이 before 만 → startAfter 인자 1개", async () => {
    const ts = new Date("2026-10-01T12:00:00.000Z");
    await listAuditLogs({ before: ts });
    expect(q.chain.startAfter).toHaveBeenCalledTimes(1);
    expect(q.chain.startAfter.mock.calls[0].length).toBe(1);
    expect(q.chain.startAfter.mock.calls[0][0]).toMatchObject({ ts: ts.toISOString() });
  });

  it("둘 다 없음 → startAfter 호출 0회", async () => {
    await listAuditLogs({});
    expect(q.chain.startAfter).not.toHaveBeenCalled();
  });

  it('beforeId "" 또는 공백 → 입력 거부', async () => {
    const caller = createCaller();
    await expect(
      caller.list({ before: "2026-10-01T12:00:00.000Z", beforeId: "" } as any)
    ).rejects.toThrow();
    await expect(
      caller.list({ before: "2026-10-01T12:00:00.000Z", beforeId: "   " } as any)
    ).rejects.toThrow();
  });

  it("beforeId 만(before 없음) → 거부", async () => {
    const caller = createCaller();
    await expect(
      caller.list({ beforeId: "doc-1" } as any)
    ).rejects.toThrow(/before/);
  });

  it('from "bad" → 거부', async () => {
    const caller = createCaller();
    await expect(
      caller.list({ from: "bad" } as any)
    ).rejects.toThrow();
  });

  it("from > to → BAD_REQUEST·조회 0회", async () => {
    const caller = createCaller();
    q.chain.get.mockClear();
    await expect(
      caller.list({
        from: "2026-10-02T00:00:00.000Z",
        to: "2026-10-01T00:00:00.000Z",
      } as any)
    ).rejects.toThrow(/시작일이 종료일보다 늦습니다/);
    expect(q.chain.get).not.toHaveBeenCalled();
  });
});
