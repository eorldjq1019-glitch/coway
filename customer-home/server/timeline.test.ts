import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import type { TrpcContext } from "./_core/context.js";
import * as adminDb from "./db/admin.js";
import * as firebaseToken from "./firebaseToken.js";

const mockAdd = vi.fn().mockResolvedValue({ id: "activity-new-001" });
const mockSet = vi.fn().mockResolvedValue(undefined);
const mockGetDoc = vi.fn();
const mockActivitiesGet = vi.fn();

const { usersMap } = vi.hoisted(() => {
  const u1: any = { id: "user-1", openId: "agent-1", email: "agent1@coway.test", role: "agent", name: "김상담", branchId: "branch-a" };
  const u2: any = { id: "user-2", openId: "agent-2", email: "agent2@coway.test", role: "agent", name: "박상담", branchId: "branch-a" };
  const u3: any = { id: "user-3", openId: "mgr-99", email: "mgr@coway.test", role: "manager", name: "이지점장", branchId: "branch-a" };
  const u4: any = { id: "user-4", openId: "agent-3", email: "agent3@coway.test", role: "agent", name: "최상담", branchId: "branch-b" };
  return {
    usersMap: { "agent-1": u1, "agent-2": u2, "agent-3": u4, "mgr-99": u3 } as Record<string, any>,
  };
});

vi.mock("./firebaseToken", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: async (cb: (tx: any) => Promise<any>) =>
      cb({
        get: mockGetDoc,
        set: mockSet,
        create: vi.fn(async (_ref: any, data: any) => { mockAdd(data); }),
        update: vi.fn(),
      }),
    collection: vi.fn((name: string) =>
      name === "consultationRequests"
        ? {
            doc: vi.fn((id: string) => ({
              id,
              get: mockGetDoc,
              set: mockSet,
              collection: vi.fn((sub: string) =>
                sub === "activities"
                  ? {
                      doc: vi.fn((actId?: string) => ({
                        id: actId || "activity-new-001",
                        create: vi.fn(async (d: any) => { mockAdd(d); }),
                      })),
                      add: mockAdd,
                      orderBy: vi.fn().mockReturnThis(),
                      limit: vi.fn().mockReturnThis(),
                      get: mockActivitiesGet,
                    }
                  : { doc: vi.fn(() => ({ create: vi.fn() })) }
              ),
            })),
          }
        : {
            doc: vi.fn((id?: string) => ({ id: id || "audit-1", create: vi.fn(), set: vi.fn() })),
            add: vi.fn().mockResolvedValue({ id: "audit-1" }),
          }
    ),
  },
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue("audit-123"),
  getUserByOpenId: vi.fn(async (openId: string) => usersMap[openId]),
  upsertUser: vi.fn().mockResolvedValue(undefined),
}));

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

describe("M5: Lead Timeline & Callback Scheduling Security Tests", () => {
  function callerAs(user: any) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: user.openId,
      email: user.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  function mockConsult(assigneeId: string | null = "agent-1", branchId = "branch-a", leadStage = "consulting") {
    mockGetDoc.mockResolvedValueOnce({
      exists: true,
      id: "consult-100",
      data: () => ({ branchId, assigneeId, leadStage }),
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId: string) => usersMap[openId]);
  });

  it("0. leadTimeline.addActivity 프로시저는 제거되어 존재하지 않아야 한다", () => {
    expect((appRouter as any)._def.procedures["leadTimeline.addActivity"]).toBeUndefined();
  });

  it("1. 담당 상담원(agent-1)은 본인 배정 리드의 타임라인 조회가 성공한다", async () => {
    mockConsult("agent-1", "branch-a", "consulting");
    mockActivitiesGet.mockResolvedValueOnce({
      docs: [
        {
          id: "act-1",
          data: () => ({
            consultationId: "consult-100",
            type: "call",
            actorId: "agent-1",
            actorName: "김상담",
            note: "고객과 1차 유선 통화 완료. 렌탈 정수기 관심 확인.",
            createdAt: new Date(),
          }),
        },
      ],
    });

    const caller = callerAs(usersMap["agent-1"]);
    const result = await caller.leadTimeline.getTimeline({ consultationId: "consult-100" });
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBe(1);
    expect(result[0].note).toBe("고객과 1차 유선 통화 완료. 렌탈 정수기 관심 확인.");
  });

  it("2. 같은 지점 다른 상담원(agent-2)이 배정 리드 조회 시 FORBIDDEN 에러로 거부된다", async () => {
    mockConsult("agent-1", "branch-a", "consulting");
    const caller = callerAs(usersMap["agent-2"]);
    await expect(
      caller.leadTimeline.getTimeline({ consultationId: "consult-100" })
    ).rejects.toThrow("다른 상담원에게 배정된 상담입니다.");
  });

  it("3. 같은 지점 미배정 상담을 상담원(agent-2)이 조회 시 조회가 허용된다", async () => {
    mockConsult(null, "branch-a", "new");
    mockActivitiesGet.mockResolvedValueOnce({ docs: [] });
    const caller = callerAs(usersMap["agent-2"]);
    const result = await caller.leadTimeline.getTimeline({ consultationId: "consult-100" });
    expect(Array.isArray(result)).toBe(true);
    expect(result).toEqual([]);
  });

  it("4. 타 지점 상담원(agent-3, branch-b)이 branch-a 상담 조회 시 FORBIDDEN 에러로 거부된다", async () => {
    mockConsult("agent-1", "branch-a", "consulting");
    const caller = callerAs(usersMap["agent-3"]);
    await expect(
      caller.leadTimeline.getTimeline({ consultationId: "consult-100" })
    ).rejects.toThrow("다른 지점의 상담 건입니다.");
  });

  it("5. 팀장(mgr-99)은 타인에게 배정된 리드라도 타임라인 조회가 허용된다", async () => {
    mockConsult("agent-1", "branch-a", "consulting");
    mockActivitiesGet.mockResolvedValueOnce({ docs: [] });
    const managerCaller = callerAs(usersMap["mgr-99"]);
    const result = await managerCaller.leadTimeline.getTimeline({ consultationId: "consult-100" });
    expect(Array.isArray(result)).toBe(true);
  });

  it("6. 재통화 일정 등록 시 consultationRequests 갱신 및 reminder 타임라인 이벤트 생성", async () => {
    mockConsult("agent-1", "branch-a", "consulting");
    const caller = callerAs(usersMap["agent-1"]);
    const futureDate = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    const result = await caller.leadTimeline.scheduleCallback({
      consultationId: "consult-100",
      callbackAt: futureDate,
      note: "내일 오전 재통화 희망",
    });

    expect(result.success).toBe(true);
    expect(mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ callbackNote: "내일 오전 재통화 희망", leadStage: "consulting" }),
      { merge: true }
    );
    expect(mockAdd).toHaveBeenCalledWith(expect.objectContaining({ type: "reminder" }));
  });
});
