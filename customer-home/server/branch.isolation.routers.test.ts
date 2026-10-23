import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import type { TrpcContext } from "./_core/context.js";
import type { User } from "./db.js";
import * as crmDb from "./db/crm.js";
import * as crmActDb from "./db/crmActivities.js";

const mockDocs: any[] = [];
const createMockQuery = (docs: any[]) => {
  const q: any = {
    _docs: docs,
    where: vi.fn(() => q),
    orderBy: vi.fn(() => q),
    limit: vi.fn(() => q),
    get: vi.fn(async () => ({
      docs: q._docs.map((d: any) => ({ id: d.id, data: () => d })),
      size: q._docs.length,
      empty: q._docs.length === 0,
    })),
    count: vi.fn(() => ({ get: vi.fn(async () => ({ data: () => ({ count: q._docs.length }) })) })),
  };
  return q;
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => createMockQuery(mockDocs)),
    runTransaction: vi.fn(),
  },
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});


function callerFor(user: User) {
  return appRouter.createCaller({
    user,
    req: { headers: {} } as any,
    res: {} as any,
  } as TrpcContext);
}

describe("COWAY-FIX-A1: 라우터 레벨 지점 격리 및 소유권 검사 통합 테스트", () => {
  const gangnamAgent = { id: "u-gn-ag", openId: "op-gn-ag", role: "agent", branchId: "gangnam" } as User;
  const bundangAgent = { id: "u-bd-ag", openId: "op-bd-ag", role: "agent", branchId: "bundang" } as User;
  const gangnamManager = { id: "u-gn-mg", openId: "op-gn-mg", role: "manager", branchId: "gangnam" } as User;
  const noBranchManager = { id: "u-no-mg", openId: "op-no-mg", role: "manager" } as User;
  const presidentUser = { id: "u-pres", openId: "op-pres", role: "president" } as User;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(crmDb, "getConsultationRequestById").mockImplementation(async (id: string) => {
      if (id === "lead-gn") return { id: "lead-gn", branchId: "gangnam", status: "new", leadStage: "new" } as any;
      if (id === "lead-bd") return { id: "lead-bd", branchId: "bundang", status: "new", leadStage: "new" } as any;
      if (id === "lead-cancelled") return { id: "lead-cancelled", branchId: "gangnam", status: "cancelled", leadStage: "cancelled" } as any;
      return null;
    });
  });

  it("(a) A지점 agent -> B지점 문서 crmActivities.add: FORBIDDEN & 쓰기 부수효과 0회", async () => {
    const addSpy = vi.spyOn(crmActDb, "addCrmActivity").mockResolvedValue({ id: "act-1" } as any);
    await expect(
      callerFor(gangnamAgent).crmActivities.add({ consultationId: "lead-bd", type: "note", note: "타지점 변조" })
    ).rejects.toThrow("다른 지점의 상담 건입니다.");
    expect(addSpy).not.toHaveBeenCalled();
  });

  it("(a) 타 지점 manager -> B지점 문서 locks.forceUnlock: FORBIDDEN", async () => {
    await expect(
      callerFor(gangnamManager).consultationLocks.forceUnlockConsultation({ consultationId: "lead-bd" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      callerFor(gangnamManager).consultationLocks.forceUnlockConsultation({ consultationId: "lead-bd" })
    ).rejects.toThrow("다른 지점의 상담 건입니다.");
  });

  it("(a) A지점 agent -> B지점 문서 leadInbox.claimLead: FORBIDDEN", async () => {
    await expect(callerFor(gangnamAgent).leadInbox.claimLead({ id: "lead-bd" })).rejects.toThrow("다른 지점의 상담 건입니다.");
  });

  it("leadInbox.claimLead: 취소/완료된 상담 선점 시 BAD_REQUEST 거부", async () => {
    await expect(callerFor(gangnamAgent).leadInbox.claimLead({ id: "lead-cancelled" })).rejects.toThrow("이미 취소되거나 완료된 상담");
  });

  it("(b) branchId 없는 manager -> leadInbox.list: FORBIDDEN (fail-closed)", async () => {
    await expect(callerFor(noBranchManager).leadInbox.list({})).rejects.toThrow("소속 지점이 없습니다.");
  });

  it("(b) branchId 없는 manager -> leadReports.getReports: FORBIDDEN (fail-closed)", async () => {
    await expect(callerFor(noBranchManager).leadReports.getReports({ from: "2026-09-01T00:00:00Z", to: "2026-09-14T23:59:59Z" })).rejects.toThrow("소속 지점이 없습니다.");
  });

  it("(c) president -> leadInbox.list: 전 지점 통과", async () => {
    const res = await callerFor(presidentUser).leadInbox.list({});
    expect(res).toHaveProperty("items");
    expect(res).toHaveProperty("agentPendingCount");
  });

  it("crmDispatcher.autoAssign: 미존재 ID -> NOT_FOUND 거부 & 타지점 접근 FORBIDDEN", async () => {
    await expect(callerFor(gangnamAgent).crmDispatcher.autoAssign({ consultationId: "lead-404" })).rejects.toThrow("상담 정보를 찾을 수 없습니다.");
    await expect(callerFor(gangnamAgent).crmDispatcher.autoAssign({ consultationId: "lead-bd" })).rejects.toThrow("다른 지점의 상담 건입니다.");
  });

  it("consultationPortal.confirmReissue: A지점 agent -> B지점 문서 접근 시 FORBIDDEN", async () => {
    await expect(callerFor(gangnamAgent).consultationPortal.confirmReissue({ consultationId: "lead-bd" })).rejects.toThrow("다른 지점의 상담 건입니다.");
  });
});
