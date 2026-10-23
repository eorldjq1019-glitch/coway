import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { User } from "./db";
import * as adminDb from "./db/admin";
import * as collections from "./db/collections";
import * as crmActivitiesDb from "./db/crmActivities";
import * as firebaseToken from "./firebaseToken";
import { firestore } from "./_core/firestore.js";

vi.mock("./firebaseToken", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(),
    collection: vi.fn(),
  },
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

describe("상담 락 Chubby 리스 정밀화 및 하트비트 연장 테스트 (B1)", () => {
  const agent1: User & { branchId?: string } = {
    id: "user-1", openId: "open-agent-1", email: "agent1@coway.test",
    name: "상담원1", role: "agent", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
    branchId: "branch-a",
  };
  const agent2: User & { branchId?: string } = {
    id: "user-2", openId: "open-agent-2", email: "agent2@coway.test",
    name: "상담원2", role: "agent", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
    branchId: "branch-a",
  };

  function callerFor(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: user.openId, email: user.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  let mockDocData: any;
  let updateSpy: any;

  beforeEach(() => {
    vi.restoreAllMocks();
    mockDocData = {
      id: "c-100",
      customerName: "홍길동",
      phone: "01012345678",
      branchId: "branch-a",
      assigneeId: null,
      lockedBy: {
        openId: "open-agent-1",
        name: "상담원1",
        lockedAt: { toMillis: () => Date.now() },
      },
    };

    updateSpy = vi.fn().mockImplementation((payload) => {
      if (payload.lockedBy) mockDocData.lockedBy = payload.lockedBy;
      return Promise.resolve();
    });

    vi.spyOn(collections, "consultationDoc").mockReturnValue({
      _isDoc: true,
      get: vi.fn().mockResolvedValue({
        exists: true,
        data: () => mockDocData,
      }),
      update: updateSpy,
    } as any);

    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId) => {
      if (openId === agent1.openId) return agent1;
      if (openId === agent2.openId) return agent2;
      return null;
    });

    vi.spyOn(firestore, "runTransaction").mockImplementation(async (fn: any) => {
      const tx = {
        get: vi.fn(async (docRef: any) => {
          if (docRef?._isDoc) return await docRef.get();
          return { exists: true, data: () => mockDocData };
        }),
        update: vi.fn((docRef: any, payload: any) => {
          if (docRef?._isDoc) return docRef.update(payload);
          return updateSpy(payload);
        }),
        set: vi.fn((docRef: any, payload: any) => updateSpy(payload)),
      };
      return await fn(tx);
    });
  });

  it("락 소유자가 heartbeatLock 호출 시 lockedAt이 현재 시각으로 갱신되어야 한다", async () => {
    const res = await callerFor(agent1).consultationLocks.heartbeatLock({ consultationId: "c-100" });
    expect(res.success).toBe(true);
    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(res.lockedBy.openId).toBe("open-agent-1");
  });

  it("다른 상담원이 heartbeatLock 호출 시 오류로 거절되어야 한다", async () => {
    await expect(
      callerFor(agent2).consultationLocks.heartbeatLock({ consultationId: "c-100" })
    ).rejects.toThrow("락 소유자만 하트비트를 갱신할 수 있습니다.");
  });

  it("락 소유자가 crmActivities.add 호출 시에도 상담 락이 자동 갱신되어야 한다", async () => {
    vi.spyOn(crmActivitiesDb, "addCrmActivity").mockResolvedValue("act-1");

    const res = await callerFor(agent1).crmActivities.add({
      consultationId: "c-100",
      type: "call",
      note: "고객과 10분 이상 상세 상담 진행 중",
    });

    expect(res.success).toBe(true);
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        lockedBy: expect.objectContaining({ openId: "open-agent-1" }),
      })
    );
  });

  it("14분에 heartbeat 갱신 시 20분 시점에도 락이 유지되어 제2상담원의 접근을 차단해야 한다", async () => {
    const t0 = Date.now();
    // t0: agent1 locks
    mockDocData.lockedBy = {
      openId: "open-agent-1",
      name: "상담원1",
      lockedAt: { toMillis: () => t0 },
    };

    // t0 + 14 min: heartbeatLock called by agent1
    const t14 = t0 + 14 * 60 * 1000;
    const dateSpy = vi.spyOn(Date, "now").mockReturnValue(t14);
    await callerFor(agent1).consultationLocks.heartbeatLock({ consultationId: "c-100" });

    // t0 + 20 min: agent2 tries to acquire lock
    // Without heartbeat, 20min > 15min would have expired.
    // With heartbeat at 14min, (20 - 14) = 6min < 15min -> STILL LOCKED!
    const t20 = t0 + 20 * 60 * 1000;
    dateSpy.mockReturnValue(t20);

    // 항목6: CONFLICT throw로 변경됨
    try {
      await callerFor(agent2).consultationLocks.lockConsultation({ consultationId: "c-100" });
      expect.unreachable("이미 선점 중인 상담은 CONFLICT 에러로 거절되어야 합니다.");
    } catch (err: any) {
      expect(err.code).toBe("CONFLICT");
      expect(err.message).toMatch(/선점 중/);
    }
  });
});
