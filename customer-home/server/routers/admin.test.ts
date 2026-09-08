import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "../routers.js";
import type { TrpcContext } from "../_core/context.js";
import type { User } from "../db.js";
import * as adminDb from "../db/admin.js";
import * as firebaseToken from "../firebaseToken.js";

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

describe("A2: admin router RBAC permissions (admin.test.ts)", () => {
  const presidentUser: User = {
    id: "u-pres", openId: "open-pres", email: "pres@coway.test", role: "president",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const managerUser: User = {
    id: "u-mgr", openId: "open-mgr", email: "mgr@coway.test", role: "manager", branchId: "gangnam",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const pendingUser: User = {
    id: "u-pending", openId: "open-pending", email: "pending@coway.test", role: "pending",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };

  const users: Record<string, User> = {
    "open-pres": presidentUser,
    "open-mgr": managerUser,
    "open-pending": pendingUser,
  };

  function callerAs(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({ user_id: user.openId, email: user.email ?? undefined } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId: string) => users[openId]);
  });

  it("(a) manager 토큰으로 approveUser 호출 시 FORBIDDEN 거절", async () => {
    const caller = callerAs(managerUser);
    await expect(caller.admin.approveUser({ openId: "open-pending", role: "agent" })).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("(a) manager 토큰으로 setUserRole 호출 시 FORBIDDEN 거절", async () => {
    const caller = callerAs(managerUser);
    await expect(caller.admin.setUserRole({ openId: "open-pending", role: "agent" })).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("(a) president 토큰으로 approveUser 및 setUserRole 호출 시 성공", async () => {
    vi.spyOn(adminDb, "updateUserRole").mockResolvedValue();
    vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
    vi.spyOn(adminDb, "upsertUser").mockResolvedValue();

    const caller = callerAs(presidentUser);
    const resApprove = await caller.admin.approveUser({ openId: "open-pending", role: "agent" });
    expect(resApprove).toEqual({ success: true });

    const resSetRole = await caller.admin.setUserRole({ openId: "open-pending", role: "manager" });
    expect(resSetRole).toEqual({ success: true });
  });

  it("동급 승격 방어: president가 대상에게 president 권한을 부여하려 하면 거절", async () => {
    const caller = callerAs(presidentUser);
    await expect(caller.admin.setUserRole({ openId: "open-pending", role: "president" })).rejects.toThrow(
      "대표(사장)는 상담원, 팀장, 지점장, 거절 권한만 지정할 수 있습니다."
    );
  });
});
