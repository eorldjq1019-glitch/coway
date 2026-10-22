import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const q = vi.hoisted(() => {
  const state = { usersDocs: [] as any[], calls: [] as any[] };
  const chain: any = {
    where: vi.fn((...a: any[]) => { state.calls.push(["where", ...a]); return chain; }),
    orderBy: vi.fn(() => chain),
    limit: vi.fn(() => chain),
    startAfter: vi.fn((...a: any[]) => { state.calls.push(["startAfter", ...a]); return chain; }),
    get: vi.fn(async () => ({ docs: state.usersDocs })),
  };
  return { state, chain };
});

vi.mock("./_core/firestore.js", () => ({ firestore: { collection: vi.fn(() => q.chain) } }));
vi.mock("./db/admin.shared.js", () => ({
  toFirestoreDoc: (d: any) => d,
  fromFirestoreDoc: (d: any) => ({ id: d.id, ...d.data() }),
}));
vi.mock("firebase-admin/firestore", () => ({
  Timestamp: { fromDate: (d: Date) => ({ ts: d.toISOString() }) },
  FieldPath: { documentId: () => "__name__" },
}));

import { listAuditLogs } from "./db/auditLogs.js";

const createAuditLog = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock("./db.js", () => ({ createAuditLog }));
vi.mock("./db/admin.js", () => ({ listAuditLogs: vi.fn().mockResolvedValue([]) }));
import { auditLogsRouter } from "./routers/auditLogsRouter.js";

function caller(role: string) {
  return auditLogsRouter.createCaller({
    user: { openId: "u1", role, branchId: "b", name: "T", email: "t@example.com" } as any,
    claims: { role, branchId: "b" }, role, branchId: "b",
  } as any);
}

beforeEach(() => { q.state.calls = []; q.state.usersDocs = []; createAuditLog.mockClear(); });

describe("audit viewer v2", () => {
  it("actorEmail → users 조회 후 actorId 조건", async () => {
    q.state.usersDocs = [{ id: "doc1", data: () => ({ openId: "open-9" }) }];
    await listAuditLogs({ actorEmail: " A@B.com " });
    expect(q.state.calls).toContainEqual(["where", "email", "==", "a@b.com"]);
    expect(q.state.calls).toContainEqual(["where", "actorId", "==", "open-9"]);
  });

  it("없는 이메일 → 빈 배열", async () => {
    expect(await listAuditLogs({ actorEmail: "none@b.com" })).toEqual([]);
    expect(q.state.calls.some((c) => c[1] === "actorId")).toBe(false);
  });

  it("before → startAfter 호출", async () => {
    await listAuditLogs({ before: new Date("2026-01-01T00:00:00Z") });
    expect(q.chain.startAfter).toHaveBeenCalledWith({ ts: "2026-01-01T00:00:00.000Z" });
  });

  it("logViewerExport → createAuditLog 1회", async () => {
    await caller("president").logViewerExport({ rowCount: 3, filters: { action: "all" } });
    expect(createAuditLog).toHaveBeenCalledTimes(1);
    expect(createAuditLog.mock.calls[0][0]).toMatchObject({ action: "auditLogs.export_csv", entityId: "viewer" });
  });

  it("manager → FORBIDDEN, 기록 0회", async () => {
    await expect(caller("manager").logViewerExport({ rowCount: 1 })).rejects.toThrow(TRPCError);
    expect(createAuditLog).not.toHaveBeenCalled();
  });
});
