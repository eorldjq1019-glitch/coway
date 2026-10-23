import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import type { TrpcContext } from "./_core/context.js";
import type { User } from "./db.js";
import * as crmDb from "./db/crm.js";
import * as crmActDb from "./db/crmActivities.js";

const mockUpdate = vi.fn();
let queryDocs: any[] = [];
const createQuery = () => {
  let whereField: string | null = null;
  let whereVal: any = null;
  const q: any = {
    where: vi.fn((field: string, _op: string, val: any) => {
      whereField = field;
      whereVal = val;
      return q;
    }),
    limit: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    get: vi.fn(async () => {
      if (whereField === "agentId" && Array.isArray(whereVal)) {
        const m = queryDocs.filter((d) => whereVal.includes(d.agentId));
        return { docs: m.map((d) => ({ id: d.id, data: () => d })), size: m.length, empty: m.length === 0 };
      }
      return { docs: queryDocs.map((d) => ({ id: d.id, data: () => d })), size: queryDocs.length, empty: queryDocs.length === 0 };
    }),
    doc: vi.fn((id: string) => ({
      id,
      get: vi.fn(async () => ({ exists: true, id, data: () => ({ id, branchId: "gangnam" }) })),
      update: mockUpdate,
    })),
  };
  return q;
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => createQuery()),
    batch: vi.fn(() => ({ set: vi.fn(), commit: vi.fn() })),
    runTransaction: vi.fn(),
  },
}));

vi.mock("./db/crmActivities.js", () => ({
  addCrmActivity: vi.fn().mockResolvedValue({ id: "act-new" }),
  listCrmActivities: vi.fn().mockResolvedValue([]),
  maskPhoneNumber: vi.fn((p: string) => p),
}));

vi.mock("./db/admin.users.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    listUsers: vi.fn().mockResolvedValue([
      { openId: "op-gn-ag1", branchId: "gangnam", role: "agent" },
      { openId: "op-gn-ag2", branchId: "gangnam", role: "agent" },
      { openId: "op-gn-mg", branchId: "gangnam", role: "manager" },
      { openId: "op-bd-mg", branchId: "bundang", role: "manager" },
    ]),
  };
});

vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});


function callerFor(user: User) {
  return appRouter.createCaller({ user, req: { headers: {}, ip: "127.0.0.1" } as any, res: {} as any } as TrpcContext);
}

describe("COWAY-FIX-A1-5 routers3: 규칙6 caller & 화이트리스트 & 레거시 예약 검증", () => {
  const ag1 = { id: "u-gn-1", openId: "op-gn-ag1", role: "agent", branchId: "gangnam" } as User;
  const gnMg = { id: "u-gn-mg", openId: "op-gn-mg", role: "manager", branchId: "gangnam" } as User;
  const bdMg = { id: "u-bd-mg", openId: "op-bd-mg", role: "manager", branchId: "bundang" } as User;
  const pres = { id: "u-pres", openId: "op-pres", role: "president" } as User;

  beforeEach(() => {
    vi.clearAllMocks();
    queryDocs = [];
    vi.spyOn(crmDb, "getConsultationRequestById").mockImplementation(async (id: string) => {
      if (id === "lead-ag2") {
        return { id: "lead-ag2", branchId: "gangnam", assigneeId: "op-gn-ag2", status: "new" } as any;
      }
      return null;
    });
  });

  it("1. 규칙6: agent1 -> agent2 배정 상담 crmActivities.add 거부 (FORBIDDEN & 쓰기 0회)", async () => {
    await expect(
      callerFor(ag1).crmActivities.add({ consultationId: "lead-ag2", type: "note", note: "침범" })
    ).rejects.toMatchObject({ code: "FORBIDDEN", message: "다른 상담원에게 배정된 상담입니다." });
    expect(crmActDb.addCrmActivity).not.toHaveBeenCalled();
  });

  it("2. 규칙6: agent1 -> agent2 배정 상담 leadInbox.claimLead 거부 (FORBIDDEN & 쓰기 0회)", async () => {
    await expect(callerFor(ag1).leadInbox.claimLead({ id: "lead-ag2" })).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "다른 상담원에게 배정된 상담입니다.",
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("3. 규칙6: agent1 -> agent2 배정 상담 consultationLocks.lockConsultation 거부 (FORBIDDEN & 쓰기 0회)", async () => {
    await expect(
      callerFor(ag1).consultationLocks.lockConsultation({ consultationId: "lead-ag2" })
    ).rejects.toMatchObject({ code: "FORBIDDEN", message: "다른 상담원에게 배정된 상담입니다." });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("4. 화이트리스트 3 라우터: TOKEN/T2/임의필드 가 목록 응답 JSON 에 없음 단언", async () => {
    queryDocs = [{
      id: "lead-leak-1",
      name: "테스트고객",
      phone: "01012345678",
      email: "leak@coway.test",
      branchId: "gangnam",
      assigneeId: "op-gn-ag1",
      status: "new",
      leadStage: "new",
      portalUrl: "/partner/p/TOKEN",
      newPortalToken: "LEAK-SENTINEL-T2",
      portalToken: "TOKEN-pt",
      confirmationToken: "TOKEN-ct",
      ipHash: "hash-ip",
      beforeJson: { secret: 1 },
      values: { pass: 2 },
      임의필드: "x",
    }];

    const listRes = await callerFor(ag1).leadInbox.list({});
    const listJson = JSON.stringify(listRes);
    expect(listJson).not.toContain("TOKEN");
    expect(listJson).not.toContain("LEAK-SENTINEL-T2");
    expect(listJson).not.toContain("임의필드");
    expect(listJson).not.toContain('"x"');

    const sinceRes = await callerFor(ag1).leadInbox.consultationRequestsSince({});
    const sinceJson = JSON.stringify(sinceRes);
    expect(sinceJson).not.toContain("TOKEN");
    expect(sinceJson).not.toContain("LEAK-SENTINEL-T2");
    expect(sinceJson).not.toContain("임의필드");
    expect(sinceJson).not.toContain('"x"');

    const searchRes = await callerFor(gnMg).leadSearch.searchLeads({});
    const searchJson = JSON.stringify(searchRes);
    expect(searchJson).not.toContain("TOKEN");
    expect(searchJson).not.toContain("LEAK-SENTINEL-T2");
    expect(searchJson).not.toContain("임의필드");
    expect(searchJson).not.toContain('"x"');
  });

  it("5. appointments 레거시 문서: branchId 없는 문서 2건 -> A지점 manager 2건, B지점 manager 0건, president 2건", async () => {
    const t0 = new Date(Date.now() - 24 * 3600e3);
    queryDocs = [
      { id: "app-leg-1", consultationId: "c-1", agentId: "op-gn-ag1", customerName: "고객1", status: "scheduled", startAt: t0, endAt: new Date(t0.getTime() + 3600e3) },
      { id: "app-leg-2", consultationId: "c-2", agentId: "op-gn-ag1", customerName: "고객2", status: "scheduled", startAt: new Date(t0.getTime() + 2 * 3600e3), endAt: new Date(t0.getTime() + 3 * 3600e3) },
    ];

    const gnList = await callerFor(gnMg).appointments.list();
    expect(gnList).toHaveLength(2);
    expect(gnList[0].branchId).toBeUndefined();

    const bdList = await callerFor(bdMg).appointments.list();
    expect(bdList).toHaveLength(0);

    const presList = await callerFor(pres).appointments.list();
    expect(presList).toHaveLength(2);
  });
});
