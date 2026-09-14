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

describe("partnerSettlementRouter — 권한 등급 검증", () => {
  const presidentUser: User = {
    id: "u-pres", openId: "open-pres", email: "pres@coway.test", role: "president",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const managerUser: User = {
    id: "u-mgr", openId: "open-mgr", email: "mgr@coway.test", role: "manager", branchId: "gangnam",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };

  const users: Record<string, User> = {
    "open-pres": presidentUser,
    "open-mgr": managerUser,
  };

  function callerAs(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue(
      { user_id: user.openId, email: user.email ?? undefined, auth_time: Math.floor(Date.now() / 1000) } as never
    );
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId: string) => users[openId]);
  });

  it("manager가 close를 호출하면 FORBIDDEN", async () => {
    const caller = callerAs(managerUser);
    await expect(
      caller.partnerSettlement.close({ yearMonth: "2026-08" })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("manager가 confirm을 호출하면 FORBIDDEN", async () => {
    const caller = callerAs(managerUser);
    await expect(
      caller.partnerSettlement.confirm({ yearMonth: "2026-08" })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("manager가 confirmHq를 호출하면 FORBIDDEN", async () => {
    const caller = callerAs(managerUser);
    await expect(
      caller.partnerSettlement.confirmHq({ yearMonth: "2026-08" })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("manager가 updatePartnerCowaySellerCode를 호출하면 FORBIDDEN", async () => {
    const caller = callerAs(managerUser);
    await expect(
      caller.partnerSettlement.updatePartnerCowaySellerCode({ code: "RC001", cowaySellerCode: "S001" })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });
});
