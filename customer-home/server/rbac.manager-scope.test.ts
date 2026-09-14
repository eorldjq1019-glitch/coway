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

  const gangnamPresident: User = {
    id: "u-pres-gn",
    openId: "open-pres-gn",
    email: "gn_pres@coway.test",
    name: "강남대표",
    role: "president",
    branchId: "gangnam",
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
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId) => {
      if (openId === gangnamPresident.openId) return gangnamPresident;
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

  it("지점장(manager)은 승인 권한이 없어 차단된다 (A2: 대표 전용 승격)", async () => {
    await expect(
      callerFor(gangnamManager).admin.approveUser({
        openId: gangnamPending.openId,
        role: "agent",
      })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("대표(president)는 본인 지점의 pending 유저를 agent로 승인할 수 있다", async () => {
    const res = await callerFor(gangnamPresident).admin.approveUser({
      openId: gangnamPending.openId,
      role: "agent",
    });
    expect(res.success).toBe(true);
    expect(adminDb.updateUserRole).toHaveBeenCalledWith(gangnamPending.openId, "agent");
  });

  it("지점장(manager)은 권한 변경 시 '사장님(대표) 이상의 권한이 필요합니다.'로 차단된다", async () => {
    await expect(
      callerFor(gangnamManager).admin.setUserRole({
        openId: bundangAgent.openId,
        role: "manager",
      })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("대표(president)라도 타 지점(bundang) 유저의 권한은 변경할 수 없다 (FORBIDDEN)", async () => {
    await expect(
      callerFor(gangnamPresident).admin.setUserRole({
        openId: bundangAgent.openId,
        role: "manager",
      })
    ).rejects.toThrow("타 지점 사용자의 권한은 변경할 수 없습니다.");
  });

  it("지점장(manager)은 유저에게 권한 부여 시도 시 '사장님(대표) 이상의 권한이 필요합니다.'로 차단된다", async () => {
    await expect(
      callerFor(gangnamManager).admin.setUserRole({
        openId: gangnamPending.openId,
        role: "president",
      })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("대표(president)는 유저에게 대표(president) 이상의 권한을 부여할 수 없다 (FORBIDDEN)", async () => {
    await expect(
      callerFor(gangnamPresident).admin.setUserRole({
        openId: gangnamPending.openId,
        role: "president",
      })
    ).rejects.toThrow("대표(사장)는 상담원, 팀장, 지점장, 거절 권한만 지정할 수 있습니다.");
  });
});
