import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "../routers.js";
import type { TrpcContext } from "../_core/context.js";
import type { User } from "../db.js";
import * as dbMod from "../db.js";
import * as firebaseToken from "../firebaseToken.js";
import * as adminMod from "./admin.js";
import { reserveAttempt, resetAuthLocksForTests, lockDocId, getLockDocForTests } from "../authLock.js";

vi.mock("../firebaseToken.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../firebaseToken.js")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

function makeContext(token: string): TrpcContext {
  return {
    user: null,
    req: { headers: { authorization: `Bearer ${token}` } } as unknown as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("authLocks router (server/routers/authLocks.test.ts)", () => {
  const presidentUser: User = {
    id: "u-pres", openId: "open-pres", email: "pres@coway.test",
    role: "president", branchId: "gangnam", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const managerUser: User = {
    id: "u-mgr", openId: "open-mgr", email: "mgr@coway.test",
    role: "manager", branchId: "gangnam", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const agentUser: User = {
    id: "u-agent", openId: "open-agent", email: "agent@coway.test",
    role: "agent", branchId: "gangnam", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const resignedUser: User = {
    id: "u-resigned", openId: "open-resigned", email: "resigned@coway.test",
    role: "resigned", branchId: "gangnam", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };

  const users: Record<string, User> = {
    "open-pres": presidentUser,
    "open-mgr": managerUser,
    "open-agent": agentUser,
    "open-resigned": resignedUser,
  };

  function callerAs(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: user.openId, email: user.email ?? undefined, auth_time: Math.floor(Date.now() / 1000),
    } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    resetAuthLocksForTests();
    vi.spyOn(dbMod, "getUserByOpenId").mockImplementation(async (openId: string) => users[openId]);
  });

  it("agent·manager 역할은 list·unlock 모두 FORBIDDEN", async () => {
    const validId = "otp_" + "a".repeat(64);

    const agentCaller = callerAs(agentUser);
    await expect(agentCaller.authLocks.list()).rejects.toThrow(TRPCError);
    await expect(agentCaller.authLocks.unlock({ id: validId })).rejects.toThrow(TRPCError);

    const managerCaller = callerAs(managerUser);
    await expect(managerCaller.authLocks.list()).rejects.toThrow(TRPCError);
    await expect(managerCaller.authLocks.unlock({ id: validId })).rejects.toThrow(TRPCError);
  });

  it("president 가 unlock 하면 문서 삭제·createAuditLog 1회(action auth_unlock)", async () => {
    const subject = "target-user";
    for (let i = 0; i < 5; i++) {
      await reserveAttempt("otp", subject, { openId: subject, email: "target@coway.test" }, 1_000_000);
    }
    const targetId = lockDocId("otp", subject);
    expect(getLockDocForTests(targetId)?.stage).toBe(1);

    const auditSpy = vi.spyOn(dbMod, "createAuditLog").mockResolvedValue({} as any);
    const caller = callerAs(presidentUser);

    const res = await caller.authLocks.unlock({ id: targetId });
    expect(res).toEqual({ success: true });

    expect(getLockDocForTests(targetId)).toBeNull();
    expect(auditSpy).toHaveBeenCalledTimes(1);
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: presidentUser.openId,
        actorEmail: presidentUser.email,
        action: "auth_unlock",
        entityType: "authLock",
        entityId: targetId,
        beforeJson: { kind: "otp", stage: 1 },
      })
    );
  });

  it("없는 id 는 NOT_FOUND", async () => {
    const caller = callerAs(presidentUser);
    const nonExistentId = "otp_" + "b".repeat(64);

    try {
      await caller.authLocks.unlock({ id: nonExistentId });
      expect.fail("should throw NOT_FOUND");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("NOT_FOUND");
      expect(err.message).toBe("잠금 기록이 없습니다.");
    }
  });

  it("id 형식이 틀리면 BAD_REQUEST", async () => {
    const caller = callerAs(presidentUser);

    try {
      await caller.authLocks.unlock({ id: "invalid-id" });
      expect.fail("should throw BAD_REQUEST");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("BAD_REQUEST");
    }
  });

  it("pw 잠금 해제 시 prev.openId 사용자가 agent 면 updateUser(openId, { disabled: false }) 1회", async () => {
    const subject = "agent-user";
    for (let i = 0; i < 5; i++) {
      await reserveAttempt("pw", subject, { openId: "open-agent", email: "agent@coway.test" }, 1_000_000);
    }
    const targetId = lockDocId("pw", subject);
    expect(getLockDocForTests(targetId)?.stage).toBe(1);

    vi.spyOn(dbMod, "createAuditLog").mockResolvedValue({} as any);
    const mockUpdateUser = vi.fn().mockResolvedValue({});
    vi.spyOn(adminMod, "getAuthClient").mockResolvedValue({ updateUser: mockUpdateUser } as any);

    const caller = callerAs(presidentUser);
    const res = await caller.authLocks.unlock({ id: targetId });
    expect(res).toEqual({ success: true });
    expect(mockUpdateUser).toHaveBeenCalledTimes(1);
    expect(mockUpdateUser).toHaveBeenCalledWith("open-agent", { disabled: false });
  });

  it("pw 잠금 해제 시 prev.openId 사용자가 resigned 면 updateUser 0회", async () => {
    const subject = "resigned-user";
    for (let i = 0; i < 5; i++) {
      await reserveAttempt("pw", subject, { openId: "open-resigned", email: "resigned@coway.test" }, 1_000_000);
    }
    const targetId = lockDocId("pw", subject);
    expect(getLockDocForTests(targetId)?.stage).toBe(1);

    vi.spyOn(dbMod, "createAuditLog").mockResolvedValue({} as any);
    const mockUpdateUser = vi.fn().mockResolvedValue({});
    vi.spyOn(adminMod, "getAuthClient").mockResolvedValue({ updateUser: mockUpdateUser } as any);

    const caller = callerAs(presidentUser);
    const res = await caller.authLocks.unlock({ id: targetId });
    expect(res).toEqual({ success: true });
    expect(mockUpdateUser).toHaveBeenCalledTimes(0);
  });

  it("AUTHLOCKUI1: 목록은 24시간 넘게 실패가 없는 기록을 빼고, active 로 지금 잠김 여부를 준다", async () => {
    const now = Date.now();
    for (let i = 0; i < 5; i++) await reserveAttempt("pw", "old-subject", { email: "old@coway.test" }, now - 2 * 24 * 60 * 60_000);
    for (let i = 0; i < 5; i++) await reserveAttempt("pw", "recent-subject", { email: "recent@coway.test" }, now - 20 * 60_000);
    for (let i = 0; i < 5; i++) await reserveAttempt("pw", "active-subject", { email: "active@coway.test" }, now);
    const res = await callerAs(presidentUser).authLocks.list();
    const ids = res.map((r) => r.id);
    expect(ids).not.toContain(lockDocId("pw", "old-subject"));
    expect(res.find((r) => r.id === lockDocId("pw", "recent-subject"))?.active).toBe(false);
    expect(res.find((r) => r.id === lockDocId("pw", "active-subject"))?.active).toBe(true);
  });
});
