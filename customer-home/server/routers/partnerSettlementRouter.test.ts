import { describe, expect, it, vi, beforeEach } from "vitest";
vi.mock("../db/featureFlags.js", async (orig) => { const m = await orig<typeof import("../db/featureFlags.js")>(); return { ...m, listFeatureFlagsWithState: async () => ({ flags: m.DEFAULT_FLAGS, state: "fresh" as const }) }; });
import { appRouter } from "../routers.js";
import { partnerSettlementRouter } from "./partnerSettlementRouter.js";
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

  it("manager가 resolveDispute를 호출하면 FORBIDDEN", async () => {
    const caller = callerAs(managerUser);
    await expect(
      caller.partnerSettlement.resolveDispute({ disputeId: "disp1", resolvedCode: "CODE_A" })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("manager가 matchHq를 호출하면 FORBIDDEN", async () => {
    const caller = callerAs(managerUser);
    await expect(
      caller.partnerSettlement.matchHq({ yearMonth: "2026-08", rows: [] })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("matchHq/confirmHq yearMonth 검증: 유효하지 않은 형식은 BAD_REQUEST", async () => {
    const caller = callerAs(presidentUser);
    for (const ym of ["2026-13", "2026-1", "2026/08", ""]) {
      await expect(
        caller.partnerSettlement.matchHq({ yearMonth: ym, rows: [] })
      ).rejects.toThrow();
      await expect(
        caller.partnerSettlement.confirmHq({ yearMonth: ym })
      ).rejects.toThrow();
    }
  });

  it("matchHq rows 상한: 501개면 BAD_REQUEST, 500개는 스키마 통과", async () => {
    const caller = callerAs(presidentUser);
    const row = { id: "1", sellerCode: "S1", orderDate: "2026-08-01", settlementAmount: 1000 };
    const rows501 = Array.from({ length: 501 }, (_, i) => ({ ...row, id: String(i) }));
    await expect(
      caller.partnerSettlement.matchHq({ yearMonth: "2026-08", rows: rows501 })
    ).rejects.toThrow();

    const rows500 = Array.from({ length: 500 }, (_, i) => ({ ...row, id: String(i) }));
    const schema = (partnerSettlementRouter as any)._def.procedures.matchHq._def.inputs[0];
    expect(() => schema.parse({ yearMonth: "2026-08", rows: rows500 })).not.toThrow();
  });
});
