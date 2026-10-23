import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import type { TrpcContext } from "./_core/context.js";
import type { User } from "./db.js";
import * as crmDb from "./db/crm.js";

const { mockAdd, mockCreate, mockListUsers, mockGetUserByOpenId } = vi.hoisted(() => {
  const mockUsers = [
    { openId: "ag-gn-1", branchId: "gangnam", role: "agent" },
    { openId: "ag-gn-2", branchId: "gangnam", role: "agent" },
    { openId: "mgr-gn-1", branchId: "gangnam", role: "manager" },
    { openId: "ag-bd-1", branchId: "bundang", role: "agent" },
    { openId: "user-resigned", branchId: "gangnam", role: "resigned" },
  ];
  return {
    mockAdd: vi.fn().mockResolvedValue({ id: "appt-new-999" }),
    mockCreate: vi.fn(),
    mockListUsers: vi.fn().mockResolvedValue(mockUsers),
    mockGetUserByOpenId: vi.fn(async (openId: string) => mockUsers.find((u) => u.openId === openId)),
  };
});

let createdDocs: any[] = [];
let queryDocs: any[] = [];

const createQuery = () => {
  const q: any = {
    where: vi.fn(() => q),
    limit: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    get: vi.fn(async () => ({
      docs: queryDocs.map((d) => ({ id: d.id, data: () => d })),
      size: queryDocs.length,
      empty: queryDocs.length === 0,
    })),
    doc: vi.fn((id?: string) => ({ id: id ?? "appt-new-999", get: async () => ({ exists: false, id: id ?? "appt-new-999", data: () => undefined }) })),
    add: mockAdd,
  };
  return q;
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => createQuery()),
    batch: vi.fn(() => ({ set: vi.fn(), commit: vi.fn() })),
    runTransaction: vi.fn(async (cb: (tx: any) => any) => cb({
      get: async (x: any) => x.get(),
      create: (ref: any, data: any) => { mockCreate(ref, data); createdDocs.push({ id: ref.id, ...data }); },
      set: (ref: any, data: any) => { mockCreate(ref, data); createdDocs.push({ id: ref.id, ...data }); },
      update: vi.fn(),
    })),
  },
}));

vi.mock("./db/admin.users.js", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  listUsers: mockListUsers,
  getUserByOpenId: mockGetUserByOpenId,
}));

vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});


function callerFor(user: User) {
  return appRouter.createCaller({ user, req: { headers: {}, ip: "127.0.0.1" } as any, res: {} as any } as TrpcContext);
}

describe("COWAY-FIX-A1-8 routers4: 검색 합집합 assignedToUserId 및 예약 권한 검증", () => {
  const gnAgent1 = { id: "u-gn-1", openId: "ag-gn-1", role: "agent", branchId: "gangnam" } as User;
  const gnMgr1 = { id: "u-mgr-1", openId: "mgr-gn-1", role: "manager", branchId: "gangnam" } as User;
  const pres1 = { id: "u-pres-1", openId: "pres-1", role: "president", branchId: "gangnam" } as User;

  const baseAppt = (agentId: string) => ({
    consultationId: "lead-gn-1", customerName: "방문고객", phone: "01012345678",
    type: "installation" as const, startAt: "2026-09-15T10:00:00.000Z", endAt: "2026-09-15T11:00:00.000Z", agentId,
  });

  beforeEach(() => {
    vi.clearAllMocks();
    createdDocs = [];
    mockCreate.mockClear();
    queryDocs = [];
    vi.spyOn(crmDb, "getConsultationRequestById").mockImplementation(async (id: string) => {
      if (id === "lead-gn-1") return { id: "lead-gn-1", branchId: "gangnam", assigneeId: "ag-gn-1", status: "new" } as any;
      if (id === "lead-gn-unassigned") return { id: "lead-gn-unassigned", branchId: "gangnam", status: "new" } as any;
      return null;
    });
  });

  it("1. 검색 합집합: assignedToUserId 만 있는 배정 리드가 agent 검색에 나오고 타인 배정 리드는 안 나온다", async () => {
    queryDocs = [
      { id: "lead-mine-assigned-to-user-id", name: "내배정고객", phone: "01011112222", branchId: "gangnam", assignedToUserId: "ag-gn-1", status: "new", leadStage: "new", createdAt: new Date() },
      { id: "lead-other-agent", name: "타인배정고객", phone: "01033334444", branchId: "gangnam", assignedToUserId: "ag-gn-2", status: "new", leadStage: "new", createdAt: new Date() },
      { id: "lead-unassigned", name: "미배정고객", phone: "01055556666", branchId: "gangnam", status: "new", leadStage: "new", createdAt: new Date() },
    ];
    const results = await callerFor(gnAgent1).leadSearch.searchLeads({});
    const ids = results.items.map((r: any) => r.id);
    expect(ids).toContain("lead-mine-assigned-to-user-id");
    expect(ids).toContain("lead-unassigned");
    expect(ids).not.toContain("lead-other-agent");
  });

  it("2. A항목: manager 가 searchLeads({assigneeId:'ag-gn-1'}) 시 assignedToUserId 리드 포함", async () => {
    queryDocs = [
      { id: "lead-assigned-to-user", name: "배정고객", phone: "01011112222", branchId: "gangnam", assignedToUserId: "ag-gn-1", leadStage: "new", createdAt: new Date() },
      { id: "lead-other-agent", name: "타인고객", phone: "01033334444", branchId: "gangnam", assignedToUserId: "ag-gn-2", leadStage: "new", createdAt: new Date() },
    ];
    const results = await callerFor(gnMgr1).leadSearch.searchLeads({ assigneeId: "ag-gn-1" });
    const ids = results.items.map((r: any) => r.id);
    expect(ids).toContain("lead-assigned-to-user");
    expect(ids).not.toContain("lead-other-agent");
  });

  it("3. appointments.create: A지점 agent 가 B지점 agentId -> FORBIDDEN (쓰기 0회)", async () => {
    await expect(callerFor(gnAgent1).appointments.create(baseAppt("ag-bd-1"))).rejects.toMatchObject({
      code: "FORBIDDEN", message: "다른 상담원의 일정은 등록할 수 없습니다.",
    });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockListUsers).not.toHaveBeenCalled();
  });

  it("4. appointments.create: A지점 agent 가 같은 지점 다른 agentId -> FORBIDDEN (쓰기 0회)", async () => {
    await expect(callerFor(gnAgent1).appointments.create(baseAppt("ag-gn-2"))).rejects.toMatchObject({
      code: "FORBIDDEN", message: "다른 상담원의 일정은 등록할 수 없습니다.",
    });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockListUsers).not.toHaveBeenCalled();
  });

  it("5. appointments.create: manager 가 같은 지점 다른 agent -> 201(성공) 및 branchId 서버 부여 (listUsers 미사용)", async () => {
    const res = await callerFor(gnMgr1).appointments.create({
      ...baseAppt("ag-gn-2"),
      consultationId: "lead-gn-unassigned",
      type: "home_visit",
    });
    expect(res.success).toBe(true);
    expect(mockCreate).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ branchId: "gangnam", agentId: "ag-gn-2", status: "scheduled" }));
    expect(mockAdd).not.toHaveBeenCalled();
    expect(createdDocs.length).toBe(1);
    expect(createdDocs[0].branchId).toBe("gangnam");
    expect(createdDocs[0].agentId).toBe("ag-gn-2");
    expect(mockListUsers).not.toHaveBeenCalled();
    expect(mockGetUserByOpenId).toHaveBeenCalledWith("ag-gn-2");
  });

  it("5b. appointments.create: 시간이 겹치는 기존 예약이 있으면 CONFLICT 로 거부 (생성 0회)", async () => {
    queryDocs = [{
      id: "appt-exist-1",
      agentId: "ag-gn-2",
      status: "scheduled",
      startAt: { toDate: () => new Date("2026-09-15T10:00:00.000Z") },
      endAt: { toDate: () => new Date("2026-09-15T11:00:00.000Z") },
    }];
    await expect(callerFor(gnMgr1).appointments.create({
      ...baseAppt("ag-gn-2"),
      consultationId: "lead-gn-unassigned",
      type: "home_visit",
    })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(createdDocs.length).toBe(0);
  });

  it("6. appointments.create: manager(gangnam) 가 B지점 agent -> FORBIDDEN (쓰기 0회)", async () => {
    await expect(callerFor(gnMgr1).appointments.create(baseAppt("ag-bd-1"))).rejects.toMatchObject({
      code: "FORBIDDEN", message: "소속 지점의 사용자에게만 일정을 배정할 수 있습니다.",
    });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockListUsers).not.toHaveBeenCalled();
  });

  it("7. appointments.create: president 가 미존재 agentId('ghost-999') -> FORBIDDEN (쓰기 0회)", async () => {
    await expect(callerFor(pres1).appointments.create(baseAppt("ghost-999"))).rejects.toMatchObject({
      code: "FORBIDDEN", message: "존재하지 않는 담당자",
    });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockListUsers).not.toHaveBeenCalled();
  });

  it("8. appointments.create: president 가 비활성(resigned) agent -> FORBIDDEN (쓰기 0회)", async () => {
    await expect(callerFor(pres1).appointments.create(baseAppt("user-resigned"))).rejects.toMatchObject({
      code: "FORBIDDEN", message: "활성 상태의 담당자만 일정을 배정할 수 있습니다.",
    });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockListUsers).not.toHaveBeenCalled();
  });
});
