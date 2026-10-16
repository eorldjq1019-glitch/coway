import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import type { TrpcContext } from "./_core/context.js";
import type { User } from "./db.js";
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
  return {
    usersMap: {
      "agent-1": u1,
      "agent-2": u2,
      "mgr-99": u3,
    } as Record<string, any>,
  };
});

vi.mock("./firebaseToken", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: mockGetDoc,
        set: mockSet,
        create: vi.fn(async (_ref: any, data: any) => {
          mockAdd(data);
        }),
        update: vi.fn(),
      };
      return cb(tx);
    },
    collection: vi.fn((name: string) => {
      if (name === "consultationRequests") {
        return {
          doc: vi.fn((id: string) => ({
            id,
            get: mockGetDoc,
            set: mockSet,
            collection: vi.fn((sub: string) => {
              if (sub === "activities") {
                return {
                  doc: vi.fn((actId?: string) => ({
                    id: actId || "activity-new-001",
                    create: vi.fn(async (d: any) => { mockAdd(d); }),
                  })),
                  add: mockAdd,
                  orderBy: vi.fn().mockReturnThis(),
                  limit: vi.fn().mockReturnThis(),
                  get: mockActivitiesGet,
                };
              }
              return { doc: vi.fn(() => ({ create: vi.fn() })) };
            }),
          })),
        };
      }
      return {
        doc: vi.fn((id?: string) => ({
          id: id || "audit-1",
          create: vi.fn(),
          set: vi.fn(),
        })),
        add: vi.fn().mockResolvedValue({ id: "audit-1" }),
      };
    }),
  },
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue("audit-123"),
  getUserByOpenId: vi.fn(async (openId: string) => usersMap[openId]),
  upsertUser: vi.fn().mockResolvedValue(undefined),
}));

function makeContext(token: string): TrpcContext {
  return {
    user: null,
    req: { headers: { authorization: `Bearer ${token}` } } as unknown as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("M5: Lead Timeline & Callback Scheduling Security Tests", () => {
  function callerAs(user: any) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({ user_id: user.openId, email: user.email ?? undefined, auth_time: Math.floor(Date.now() / 1000) } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId: string) => usersMap[openId]);
  });

  it("1. 담당 상담원(agent-1)은 본인 배정 리드에 활동 기록 및 타임라인 조회가 성공한다", async () => {
    mockGetDoc.mockResolvedValueOnce({
      exists: true,
      id: "consult-100",
      data: () => ({
        branchId: "branch-a",
        assigneeId: "agent-1",
        leadStage: "consulting",
      }),
    });

    const caller = callerAs(usersMap["agent-1"]);
    const result = await caller.leadTimeline.addActivity({
      consultationId: "consult-100",
      type: "call",
      note: "고객과 1차 유선 통화 완료. 렌탈 정수기 관심 확인.",
      newStage: "consulting",
    });

    expect(result.success).toBe(true);
    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        consultationId: "consult-100",
        type: "call",
        actorId: "agent-1",
      })
    );
  });

  it("2. 다른 상담원(agent-2)이 접근 시 FORBIDDEN 에러로 거부된다", async () => {
    mockGetDoc.mockResolvedValueOnce({
      exists: true,
      id: "consult-100",
      data: () => ({
        branchId: "branch-a",
        assigneeId: "agent-1",
        leadStage: "consulting",
      }),
    });

    const caller = callerAs(usersMap["agent-2"]);
    await expect(
      caller.leadTimeline.addActivity({
        consultationId: "consult-100",
        type: "note",
        note: "타 상담원이 임의 메모 시도",
      })
    ).rejects.toThrow("다른 상담원에게 배정된 상담입니다.");
  });

  it("3. 팀장(manager)은 타인에게 배정된 리드라도 활동 추가 및 열람이 허용된다", async () => {
    mockGetDoc.mockResolvedValueOnce({
      exists: true,
      id: "consult-100",
      data: () => ({
        branchId: "branch-a",
        assigneeId: "agent-1",
        leadStage: "consulting",
      }),
    });

    const managerCaller = callerAs(usersMap["mgr-99"]);
    const result = await managerCaller.leadTimeline.addActivity({
      consultationId: "consult-100",
      type: "note",
      note: "지점장 코칭 메모 남김",
    });

    expect(result.success).toBe(true);
    expect(mockAdd).toHaveBeenCalled();
  });

  it("4. 재통화 일정 등록 시 consultationRequests 갱신 및 reminder 타임라인 이벤트 생성", async () => {
    mockGetDoc.mockResolvedValueOnce({
      exists: true,
      id: "consult-100",
      data: () => ({
        branchId: "branch-a",
        assigneeId: "agent-1",
        leadStage: "consulting",
      }),
    });

    const caller = callerAs(usersMap["agent-1"]);
    const futureDate = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    const result = await caller.leadTimeline.scheduleCallback({
      consultationId: "consult-100",
      callbackAt: futureDate,
      note: "내일 오전 재통화 희망",
    });

    expect(result.success).toBe(true);
    expect(mockSet).toHaveBeenCalledWith(
      expect.objectContaining({
        callbackNote: "내일 오전 재통화 희망",
        leadStage: "consulting",
      }),
      { merge: true }
    );
    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "reminder",
      })
    );
  });
});
