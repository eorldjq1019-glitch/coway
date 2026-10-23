import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { User } from "./db";
import * as db from "./db.js";
import * as collections from "./db/collections";
import * as firebaseToken from "./firebaseToken";

vi.mock("./firebaseToken", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

vi.mock("./db/slaConfig.js", () => ({ getSlaMinutes: async () => 240, slaMinutesFrom: () => 240 }));

vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});


function makeContext(token: string): TrpcContext {
  return {
    user: null,
    req: { headers: { authorization: `Bearer ${token}` } } as unknown as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("단일 브랜치 격리 및 다중 지점 누설 차단 테스트 (C1/R24)", () => {
  const gangnamManager: User & { branchId?: string } = {
    id: "user-mgr-gangnam",
    openId: "open-mgr-gangnam",
    email: "gangnam@coway.test",
    role: "manager",
    branchId: "gangnam",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const bundangAgent: User & { branchId?: string } = {
    id: "user-agent-bundang",
    openId: "open-agent-bundang",
    email: "bundang@coway.test",
    role: "agent",
    branchId: "bundang",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const presidentUser: User & { branchId?: string } = {
    id: "user-pres",
    openId: "open-pres",
    email: "ceo@coway.test",
    role: "president",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  function callerFor(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: user.openId,
      email: user.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(db, "getUserByOpenId").mockImplementation(async (openId) => {
      if (openId === gangnamManager.openId) return gangnamManager as User;
      if (openId === bundangAgent.openId) return bundangAgent as User;
      if (openId === presidentUser.openId) return presidentUser as User;
      return null;
    });
    vi.spyOn(db, "createAuditLog").mockResolvedValue();
  });

  it("수기 리드 생성 시 상담원 소속 branchId가 자동 주입되어야 한다", async () => {
    const setMock = vi.fn().mockResolvedValue(undefined);
    const addActivityMock = vi.fn().mockResolvedValue({ id: "act-1" });

    vi.spyOn(collections, "consultationDoc").mockReturnValue({
      set: setMock,
    } as any);
    vi.spyOn(collections, "activitiesOf").mockReturnValue({
      add: addActivityMock,
    } as any);

    const res = await callerFor(gangnamManager as User).adminOps.createManualConsultation({
      name: "강남고객",
      phone: "01012345678",
      inboundChannel: "phone_inbound",
    });

    expect(res.success).toBe(true);
    expect(setMock).toHaveBeenCalledWith(
      expect.objectContaining({
        branchId: "gangnam",
        customerName: expect.stringMatching(/^enc:v1:/),
      })
    );
  });

  it("지점 관리자/상담원은 본인 소속 지점의 리드만 조회되고 타 지점 리드는 필터링되어야 한다", async () => {
    vi.spyOn(db, "listConsultationRequests")
      .mockResolvedValueOnce([
        { id: "lead-1", customerName: "강남고객1", branchId: "gangnam" },
        { id: "lead-2", customerName: "분당고객1", branchId: "bundang" },
        { id: "lead-3", customerName: "강남고객2", branchId: "gangnam" },
      ] as any)
      .mockResolvedValueOnce([
        { id: "lead-1", customerName: "강남고객1", branchId: "gangnam" },
        { id: "lead-2", customerName: "분당고객1", branchId: "bundang", assigneeId: "open-agent-bundang" },
        { id: "lead-3", customerName: "분당고객2", branchId: "bundang", assigneeId: "open-agent-bundang" },
      ] as any);

    // 강남 지점장 조회 -> 강남 리드 + 미지정 리드만 반환 (분당 제외)
    const gangnamLeads = await callerFor(gangnamManager as User).adminOps.consultationRequests();
    expect(gangnamLeads.length).toBe(2);
    expect(gangnamLeads.map((l: any) => l.id)).toEqual(["lead-1", "lead-3"]);

    // 분당 상담원 조회 -> 분당 리드 + 미지정 리드만 반환 (강남 제외)
    const bundangLeads = await callerFor(bundangAgent as User).adminOps.consultationRequests();
    expect(bundangLeads.length).toBe(2);
    expect(bundangLeads.map((l: any) => l.id)).toEqual(["lead-2", "lead-3"]);
  });

  it("대표(president)는 전 지점의 통합 리드를 모두 열람할 수 있어야 한다", async () => {
    const mockConsultations = [
      { id: "lead-1", customerName: "강남고객1", branchId: "gangnam" },
      { id: "lead-2", customerName: "분당고객1", branchId: "bundang" },
    ];

    vi.spyOn(db, "listConsultationRequests").mockResolvedValue(mockConsultations as any);

    const allLeads = await callerFor(presidentUser as User).adminOps.consultationRequests();
    expect(allLeads.length).toBe(2);
  });

  it("listAssignees 호출 시 본인 지점의 상담원만 조회되어야 한다", async () => {
    const mockAssignees = [
      { id: "a1", openId: "op-1", name: "강남상담원", role: "agent", status: "on_duty", branchId: "gangnam" },
      { id: "a2", openId: "op-2", name: "분당상담원", role: "agent", status: "on_duty", branchId: "bundang" },
    ];

    vi.spyOn(db, "listAssignees").mockResolvedValue(mockAssignees as any);

    const gangnamAssignees = await callerFor(gangnamManager as User).admin.listAssignees();
    expect(gangnamAssignees.length).toBe(1);
    expect(gangnamAssignees[0].name).toBe("강남상담원");
  });
});
