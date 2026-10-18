import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "../routers.js";
import type { TrpcContext } from "../_core/context.js";
import type { User } from "../db.js";
import * as adminDb from "../db/admin.js";
import * as scaleDb from "../db/scaleThresholds.js";
import * as auditDb from "../db/auditLogs.js";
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

describe("systemConfigsScale router tests", () => {
  const developerUser: User = {
    id: "u-dev", openId: "open-dev", email: "dev@coway.test", role: "super_admin", branchId: "gangnam",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const presidentUser: User = {
    id: "u-pres", openId: "open-pres", email: "pres@coway.test", role: "president", branchId: "gangnam",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const managerUser: User = {
    id: "u-mgr", openId: "open-mgr", email: "mgr@coway.test", role: "manager", branchId: "gangnam",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const agentUser: User = {
    id: "u-agent", openId: "open-agent", email: "agent@coway.test", role: "agent", branchId: "gangnam",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };

  const users: Record<string, User> = {
    "open-dev": developerUser,
    "open-pres": presidentUser,
    "open-mgr": managerUser,
    "open-agent": agentUser,
  };

  function callerAs(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: user.openId, email: user.email ?? undefined, auth_time: Math.floor(Date.now() / 1000),
    } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId: string) => users[openId]);
  });

  it("1. developer 가 getScaleThresholds 호출 → 기본값 객체 반환, manager 는 FORBIDDEN", async () => {
    vi.spyOn(scaleDb, "getScaleThresholds").mockResolvedValue(scaleDb.DEFAULT_SCALE_THRESHOLDS);
    const devCaller = callerAs(developerUser);
    const result = await devCaller.systemConfigs.getScaleThresholds();
    expect(result).toHaveProperty("errorsWarn");
    expect(result).toHaveProperty("errorsSentry");
    expect(result).toHaveProperty("visitorsWarn");
    expect(result).toHaveProperty("errorsMax");
    expect(result).toHaveProperty("visitorsMax");

    const mgrCaller = callerAs(managerUser);
    await expect(mgrCaller.systemConfigs.getScaleThresholds()).rejects.toThrow("개발자(시스템 총괄) 권한이 필요합니다.");
  });

  it("2. agent 가 updateScaleThresholds 호출 → FORBIDDEN 거절", async () => {
    const caller = callerAs(agentUser);
    await expect(
      caller.systemConfigs.updateScaleThresholds({
        errorsWarn: 3000, errorsSentry: 4500, visitorsWarn: 8000, errorsMax: 5000, visitorsMax: 10000,
      })
    ).rejects.toThrow("개발자(시스템 총괄) 권한이 필요합니다.");
  });

  it("3. president 호출 시 FORBIDDEN, developer 호출 시 saveScaleThresholds 호출 및 { success: true } 반환", async () => {
    const saveSpy = vi.spyOn(scaleDb, "saveScaleThresholds").mockResolvedValue(undefined);
    vi.spyOn(auditDb, "createAuditLog").mockResolvedValue(undefined);
    const presCaller = callerAs(presidentUser);
    const payload = {
      errorsWarn: 2500, errorsSentry: 4000, visitorsWarn: 7000, errorsMax: 4800, visitorsMax: 9500,
    };
    await expect(presCaller.systemConfigs.updateScaleThresholds(payload)).rejects.toThrow("개발자(시스템 총괄) 권한이 필요합니다.");
    expect(saveSpy).not.toHaveBeenCalled();

    const devCaller = callerAs(developerUser);
    const res = await devCaller.systemConfigs.updateScaleThresholds(payload);
    expect(saveSpy).toHaveBeenCalledWith(payload);
    expect(res).toEqual({ success: true });
  });

  it("4. 음수 입력값으로 updateScaleThresholds 호출 → zod 검증 에러 거절", async () => {
    const caller = callerAs(developerUser);
    await expect(
      caller.systemConfigs.updateScaleThresholds({
        errorsWarn: -1, errorsSentry: 4500, visitorsWarn: 8000, errorsMax: 5000, visitorsMax: 10000,
      })
    ).rejects.toThrow();
  });
});
