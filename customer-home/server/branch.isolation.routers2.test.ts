import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import type { TrpcContext } from "./_core/context.js";
import type { User } from "./db.js";
import * as crmDb from "./db/crm.js";
import * as dbModule from "./db.js";
import * as dispatcherDb from "./db/crmDispatcher.js";

const { mockSet, mockUpdate, mockCommit, mockBatchSet, mockAdd, mockTxGetAll } = vi.hoisted(() => ({
  mockSet: vi.fn(), mockUpdate: vi.fn(), mockCommit: vi.fn().mockResolvedValue(undefined),
  mockBatchSet: vi.fn(), mockAdd: vi.fn().mockResolvedValue({ id: "mock-appt" }), mockTxGetAll: vi.fn(),
}));
const txDocMap = new Map<string, Record<string, unknown>>([
  ["lead-gn", { id: "lead-gn", branchId: "gangnam", status: "new", leadStage: "new" }], ["lead-bd", { id: "lead-bd", branchId: "bundang", status: "new", leadStage: "new" }],
  ["lead-assigned", { id: "lead-assigned", branchId: "gangnam", assigneeId: "op-gn-ag", status: "new", leadStage: "new" }],
]);

const mockDoc = (id: string = "mock-id") => ({
  id, _isDoc: true, set: mockSet, update: mockUpdate,
  get: vi.fn(async () => ({
    exists: !id.startsWith("appt-new"), id,
    data: () => ({ id, ...(id === "op-no-role" ? {} : { role: "agent" }), branchId: id?.includes("bd") ? "bundang" : "gangnam" }),
  })),
});

const makeQuery = (colName: string = "default", filters: Array<[string, string, unknown]> = []) => ({
  _isQuery: true, _collection: colName,
  where: vi.fn((f: string, op: string, v: unknown) => makeQuery(colName, [...filters, [f, op, v]])),
  limit: vi.fn().mockReturnThis(), orderBy: vi.fn().mockReturnThis(),
  doc: vi.fn((id?: string) => mockDoc(id || "appt-new-id")), add: mockAdd,
  get: vi.fn(async () => {
    const matchAssigned = filters.some(([f, , v]) => f === "assignedToUserId" && v === "op-gn-ag");
    return matchAssigned
      ? { docs: [{ id: "lead-assigned-only", data: () => ({ id: "lead-assigned-only", assignedToUserId: "op-gn-ag", branchId: "gangnam", name: "홍길동" }) }], size: 1, empty: false }
      : { docs: [], size: 0, empty: true };
  }),
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((name: string) => makeQuery(name)),
    batch: vi.fn(() => ({ set: mockBatchSet, commit: mockCommit })),
    runTransaction: vi.fn(async (fn: any) => {
      const tx: any = {
        get: vi.fn(async (refOrQuery: any) => {
          if (refOrQuery?._isQuery) {
            if (refOrQuery._collection === "appointments") return { docs: [], size: 0, empty: true };
            throw new Error(`Unsupported tx.get query: ${refOrQuery._collection}`);
          }
          if (refOrQuery?._isDoc || (refOrQuery && "id" in refOrQuery)) {
            const found = txDocMap.get(refOrQuery.id);
            return found ? { exists: true, id: refOrQuery.id, data: () => found } : { exists: false, id: refOrQuery.id, data: () => undefined };
          }
          throw new Error("Unsupported target in tx.get");
        }),
        getAll: vi.fn(async (...refs: any[]) => {
          mockTxGetAll(refs.length);
          return Promise.all(refs.map((r: any) => tx.get(r)));
        }),
        create: vi.fn((ref: any, data: any) => { mockAdd(data); }),
        set: vi.fn((ref: any, data: any) => { mockAdd(data); }),
        update: vi.fn((ref: any, patch: any) => { mockCommit(); mockUpdate(patch); }),
      };
      return await fn(tx);
    }),
  },
}));

vi.mock("./db.js", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createAuditLog: vi.fn().mockResolvedValue(undefined),
  updateConsultationRequest: vi.fn().mockResolvedValue({ success: true }),
  updateOperationsLead: vi.fn().mockResolvedValue({ id: "lead-gn", portalToken: "tok", confirmationToken: "c-tok" }),
}));

vi.mock("./db/crmDispatcher.js", () => ({
  dispatchNextAvailableAgent: vi.fn().mockResolvedValue({ agentId: "ag-1", assigned: true }),
  prepareSmsTemplate: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});


function callerFor(user: User) {
  return appRouter.createCaller({ user, req: { headers: {}, ip: "127.0.0.1" } as any, res: {} as any } as TrpcContext);
}

describe("COWAY-FIX-A1-2: 라우터 지점 격리 3변형 및 무결성 보강 테스트", () => {
  const gnAg = { id: "u-gn-ag", openId: "op-gn-ag", role: "agent", branchId: "gangnam" } as User;
  const gnMg = { id: "u-gn-mg", openId: "op-gn-mg", role: "manager", branchId: "gangnam" } as User;
  const noMg = { id: "u-no-mg", openId: "op-no-mg", role: "manager" } as User, pres = { id: "u-pres", openId: "op-pres", role: "president" } as User;
  const apptInput = { consultationId: "lead-bd", customerName: "고객", phone: "01012345678", type: "installation" as const, startAt: "2026-09-14T10:00:00.000Z", endAt: "2026-09-14T11:00:00.000Z", agentId: "op-gn-ag" };

  beforeEach(() => {
    vi.clearAllMocks();
    mockTxGetAll.mockClear();
    vi.spyOn(crmDb, "getConsultationRequestById").mockImplementation(async (id: string) => (
      id === "lead-gn" ? { id: "lead-gn", branchId: "gangnam", status: "new" } as any :
      id === "lead-bd" ? { id: "lead-bd", branchId: "bundang", status: "new" } as any :
      id === "lead-assigned" ? { id: "lead-assigned", branchId: "gangnam", assigneeId: "op-gn-ag", status: "new" } as any :
      id === "lead-none" ? { id: "lead-none", branchId: "gangnam", status: "new" } as any : null));
  });

  it("1-1. appointments.list: branchId 없는 manager -> FORBIDDEN", async () => {
    await expect(callerFor(noMg).appointments.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("1-2. appointments.list: president -> 통과", async () => {
    expect(Array.isArray(await callerFor(pres).appointments.list())).toBe(true);
  });
  it("2-1. appointments.create: A지점 agent->B문서 FORBIDDEN & add 0회", async () => {
    await expect(callerFor(gnAg).appointments.create(apptInput)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mockAdd).not.toHaveBeenCalled();
  });
  it("2-2. appointments.create: president 통과 & add 호출", async () => {
    const res = await callerFor(pres).appointments.create(apptInput);
    expect(res.success).toBe(true);
    expect(mockAdd).toHaveBeenCalled();
  });
  it("2-3. appointments.create: role 없는 target -> FORBIDDEN", async () => {
    await expect(callerFor(pres).appointments.create({ ...apptInput, agentId: "op-no-role" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("3-1. leadSearch.searchLeads: branchId 없는 manager -> FORBIDDEN", async () => {
    await expect(callerFor(noMg).leadSearch.searchLeads({})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("3-2. leadSearch.searchLeads: president -> 통과", async () => {
    const res = await callerFor(pres).leadSearch.searchLeads({});
    expect(Array.isArray(res.items)).toBe(true);
  });
  it("4-1. leadSearch.bulkUpdate: 2개 중 1개 타지점 시 FORBIDDEN & batch.commit 0회", async () => {
    await expect(callerFor(gnMg).leadSearch.bulkUpdate({ ids: ["lead-gn", "lead-bd"], status: "contacted" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mockCommit).not.toHaveBeenCalled();
  });
  it("4-2. leadSearch.bulkUpdate: branchId 없는 manager -> FORBIDDEN", async () => {
    await expect(callerFor(noMg).leadSearch.bulkUpdate({ ids: ["lead-gn"] })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("4-3. leadSearch.bulkUpdate: president 통과 & batch.commit 호출", async () => {
    const res = await callerFor(pres).leadSearch.bulkUpdate({ ids: ["lead-bd"], status: "contacted" });
    expect(res.success).toBe(true);
    expect(mockCommit).toHaveBeenCalled();
    expect(mockTxGetAll).toHaveBeenCalledTimes(1);
    expect(mockTxGetAll).toHaveBeenCalledWith(1);
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ status: "contacted" }));
  });
  it("4-4. leadSearch.bulkUpdate: 미존재 id 혼합 시 존재하는 리드만 업데이트", async () => {
    const res = await callerFor(pres).leadSearch.bulkUpdate({ ids: ["lead-bd", "lead-none"], status: "contacted" });
    expect(res.success).toBe(true);
    expect(mockTxGetAll).toHaveBeenCalledWith(2);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });
  it("5-1. adminOps.unmaskConsultationPhone: A지점 agent->B문서 FORBIDDEN & audit 0회", async () => {
    await expect(callerFor(gnAg).adminOps.unmaskConsultationPhone({ consultationId: "lead-bd", reason: "상담 확인" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbModule.createAuditLog).not.toHaveBeenCalled();
  });
  it("5-2. adminOps.unmaskConsultationPhone: branchId 없는 manager -> FORBIDDEN", async () => {
    await expect(callerFor(noMg).adminOps.unmaskConsultationPhone({ consultationId: "lead-gn", reason: "상담 확인" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("5-3. adminOps.unmaskConsultationPhone: president 통과", async () => {
    expect(await callerFor(pres).adminOps.unmaskConsultationPhone({ consultationId: "lead-bd", reason: "상담 확인" })).toHaveProperty("phone");
  });
  it("6-1. adminOps.updateConsultationRequest: A지점 agent->B문서 FORBIDDEN & update 0회", async () => {
    await expect(callerFor(gnAg).adminOps.updateConsultationRequest({ id: "lead-bd", status: "contacted" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbModule.updateConsultationRequest).not.toHaveBeenCalled();
  });
  it("6-2. adminOps.updateConsultationRequest: president 통과", async () => {
    expect((await callerFor(pres).adminOps.updateConsultationRequest({ id: "lead-bd", status: "contacted" })).success).toBe(true);
  });
  it("7-1. marketingConsents.optOut: A지점 manager->B문서 FORBIDDEN & update 0회", async () => {
    await expect(callerFor(gnMg).marketingConsents.optOut({ id: "lead-bd", reason: "철회" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mockUpdate).not.toHaveBeenCalled();
  });
  it("7-2. marketingConsents.optOut: branchId 없는 manager -> FORBIDDEN", async () => {
    await expect(callerFor(noMg).marketingConsents.optOut({ id: "lead-gn", reason: "철회" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("7-3. marketingConsents.optOut: president 통과", async () => {
    expect((await callerFor(pres).marketingConsents.optOut({ id: "lead-bd", reason: "철회" })).success).toBe(true);
  });
  it("8-1. partnerAdmin.updateLead: A지점 agent->B문서 FORBIDDEN & update 0회", async () => {
    await expect(callerFor(gnAg).partnerAdmin.updateLead({ id: "lead-bd" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbModule.updateOperationsLead).not.toHaveBeenCalled();
  });
  it("8-2. partnerAdmin.updateLead: 통과 시 응답에 portalToken 없음 단언", async () => {
    const res: any = await callerFor(gnAg).partnerAdmin.updateLead({ id: "lead-gn" });
    expect(res.portalToken).toBeUndefined();
    expect(res.confirmationToken).toBeUndefined();
  });
  it("9-1. crmDispatcher.autoAssign: 미존재 ID -> NOT_FOUND", async () => {
    await expect(callerFor(gnAg).crmDispatcher.autoAssign({ consultationId: "lead-404" })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("9-2. crmDispatcher.autoAssign: A지점 agent->B문서 FORBIDDEN", async () => {
    await expect(callerFor(gnAg).crmDispatcher.autoAssign({ consultationId: "lead-bd" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("9-3. crmDispatcher.autoAssign: 이미 담당자 배정 건 -> CONFLICT", async () => {
    await expect(callerFor(gnAg).crmDispatcher.autoAssign({ consultationId: "lead-assigned" })).rejects.toMatchObject({ code: "CONFLICT" });
  });
  it("9-4. crmDispatcher.autoAssign: 클라 branchId 무시 & 리드 소속 지점 배정", async () => {
    await callerFor(gnAg).crmDispatcher.autoAssign({ consultationId: "lead-gn" });
    expect(dispatcherDb.dispatchNextAvailableAgent).toHaveBeenCalledWith("gangnam", "lead-gn");
  });
  it("10-1. leadTimeline.inboxLeads: assignedToUserId 만 있는 리드가 본인 목록에 포함", async () => {
    expect((await callerFor(gnAg).leadTimeline.inboxLeads({ scope: "my" })).some((item) => item.id === "lead-assigned-only")).toBe(true);
  });
});
