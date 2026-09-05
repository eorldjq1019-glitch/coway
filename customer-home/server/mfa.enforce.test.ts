import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { router, firebaseAuthedProcedure } from "./_core/trpc.js";
import { ENV } from "./_core/env.js";

const testRouter = router({
  statusCheck: firebaseAuthedProcedure.query(({ ctx }) => {
    return {
      role: ctx.user?.role,
      mfaSetupRequired: (ctx as any).mfaSetupRequired ?? false,
    };
  }),
});

describe("HOTFIX M47: MFA Enforce Relaxation & 2-Stage Guard", () => {
  let originalGrace: string;

  beforeEach(() => {
    originalGrace = ENV.mfaSetupGraceUntil;
  });

  afterEach(() => {
    (ENV as any).mfaSetupGraceUntil = originalGrace;
  });

  it("(i) manager·mfaEnabled=false → 차단 없이 통과하며 ctx.mfaSetupRequired === true", async () => {
    (ENV as any).mfaSetupGraceUntil = "";
    const caller = testRouter.createCaller({
      user: { openId: "mgr-001", role: "manager", mfaEnabled: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    const result = await caller.statusCheck();
    expect(result.role).toBe("manager");
    expect(result.mfaSetupRequired).toBe(true);
  });

  it("(ii) manager·mfaEnabled=true·mfaVerified=false → FORBIDDEN 차단", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "mgr-002", role: "manager", mfaEnabled: true, mfaVerified: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    await expect(caller.statusCheck()).rejects.toThrow(/2단계 인증\(MFA\)이 필요합니다/);
  });

  it("(iii) agent → MFA 미등록이어도 영향 없음 (통과 & mfaSetupRequired=false)", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "agt-001", role: "agent", mfaEnabled: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    const result = await caller.statusCheck();
    expect(result.role).toBe("agent");
    expect(result.mfaSetupRequired).toBe(false);
  });

  it("(iv) manager·mfaEnabled=false + MFA_SETUP_GRACE_UNTIL 만료 시 → FORBIDDEN 차단", async () => {
    (ENV as any).mfaSetupGraceUntil = "2020-01-01"; // 과거 일자 (유예기간 만료)
    const caller = testRouter.createCaller({
      user: { openId: "mgr-003", role: "manager", mfaEnabled: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    await expect(caller.statusCheck()).rejects.toThrow(/MFA_SETUP_REQUIRED/);
  });

  it("(v) manager·mfaEnabled=false + MFA_SETUP_GRACE_UNTIL 유효 시 → 통과 & mfaSetupRequired=true", async () => {
    (ENV as any).mfaSetupGraceUntil = "2099-12-31"; // 미래 일자 (유예기간 내)
    const caller = testRouter.createCaller({
      user: { openId: "mgr-004", role: "manager", mfaEnabled: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    const result = await caller.statusCheck();
    expect(result.role).toBe("manager");
    expect(result.mfaSetupRequired).toBe(true);
  });
});
