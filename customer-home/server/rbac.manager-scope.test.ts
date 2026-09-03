import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { User } from "./db";
import * as adminDb from "./db/admin";
import * as firebaseToken from "./firebaseToken";

vi.mock("./firebaseToken", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

function makeContext(token: string): TrpcContext {
  return {
    user: null,
    req: { headers: { authorization: `Bearer ${token}` } } as unknown as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("마스터 화면 지점장/사장님 권한 스코프 및 재정렬 테스트 (E2/R25)", () => {
  const gangnamManager: User = {
    id: "u-mgr-gn",
    openId: "open-mgr-gn",
    email: "gn_mgr@coway.test",
    name: "강남지점장",
    role: "manager",
    branchId: "gangnam",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const gangnamPending: User = {
    id: "u-pnd-gn",
    openId: "open-pnd-gn",
    email: "gn_pnd@coway.test",
    name: "강남지원자",
    role: "pending",
    branchId: "gangnam",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const bundangAgent: User = {
    id: "u-agt-bd",
    openId: "open-agt-bd",
    email: "bd_agt@coway.test",
    name: "분당상담원",
    role: "agent",
    branchId: "bundang",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  function callerFor(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: user.openId,
      email: user.email ?? undefined,
    } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId) => {
      if (openId === gangnamManager.openId) return gangnamManager;
      if (openId === gangnamPending.openId) return gangnamPending;
      if (openId === bundangAgent.openId) return bundangAgent;
      return null;
    });
    vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
    vi.spyOn(adminDb, "updateUserRole").mockResolvedValue();
  });

  it("지점장(manager)은 본인 지점(branchId) 유저만 조회할 수 있다", async () => {
    const allUsers = [
      gangnamManager,
      gangnamPending,
      bundangAgent,
      { id: "u-dev", openId: "open-dev", role: "developer", branchId: undefined },
    ];
    vi.spyOn(adminDb, "listUsers").mockResolvedValue(allUsers as any);

    const res = await callerFor(gangnamManager).admin.listUsers();
    // 강남 유저만 반환 (분당, dev 제외)
    expect(res.map((u: any) => u.openId)).toEqual([gangnamManager.openId, gangnamPending.openId]);
  });

  it("지점장(manager)은 본인 지점의 pending 유저를 agent로 승인할 수 있다", async () => {
    const res = await callerFor(gangnamManager).admin.approveUser({
      openId: gangnamPending.openId,
      role: "agent",
    });
    expect(res.success).toBe(true);
    expect(adminDb.updateUserRole).toHaveBeenCalledWith(gangnamPending.openId, "agent");
  });

  it("지점장(manager)은 타 지점(bundang) 유저의 권한을 변경할 수 없다 (FORBIDDEN)", async () => {
    await expect(
      callerFor(gangnamManager).admin.setUserRole({
        openId: bundangAgent.openId,
        role: "manager",
      })
    ).rejects.toThrow("타 지점 사용자의 권한은 변경할 수 없습니다.");
  });

  it("지점장(manager)은 유저에게 사장님(president) 이상의 권한을 부여할 수 없다 (FORBIDDEN)", async () => {
    await expect(
      callerFor(gangnamManager).admin.setUserRole({
        openId: gangnamPending.openId,
        role: "president",
      })
    ).rejects.toThrow("지점장은 상담원/팀장 권한만 부여할 수 있습니다.");
  });
});
