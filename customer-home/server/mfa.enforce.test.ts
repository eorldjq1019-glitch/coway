import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { router, firebaseAuthedProcedure } from "./_core/trpc.js";
import { ENV } from "./_core/env.js";
import { securityMfaRouter } from "./routers/securityMfa.js";
import { clearMemoryMfaStore } from "./db/userMfa.js";

const testRouter = router({
  statusCheck: firebaseAuthedProcedure.query(({ ctx }) => {
    return {
      role: ctx.user?.role,
      mfaSetupRequired: (ctx as any).mfaSetupRequired ?? false,
    };
  }),
  securityMfa: securityMfaRouter,
});

describe("M47b: MFA Enforcement & Promotion Guard", () => {
  let originalGrace: string;

  beforeEach(() => {
    clearMemoryMfaStore();
    originalGrace = ENV.mfaSetupGraceUntil;
    (ENV as any).mfaSetupGraceUntil = "";
  });

  afterEach(() => {
    (ENV as any).mfaSetupGraceUntil = originalGrace;
  });

  it("(1) manager 미등록 시 다른 프로시저는 FORBIDDEN MFA_SETUP_REQUIRED 차단된다", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "mgr-001", role: "manager", mfaEnabled: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    await expect(caller.statusCheck()).rejects.toThrow(/MFA_SETUP_REQUIRED/);
  });

  it("(2) 미등록 manager라도 securityMfa.enroll.start 호출은 허용된다", async () => {
    const caller = testRouter.createCaller({
      user: { openId: `mgr-enf-002-${Date.now()}`, role: "manager", mfaEnabled: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    const res = await caller.securityMfa.enroll.start();
    expect(res.secret).toBeDefined();
    expect(res.backupCodes).toHaveLength(8);
  });

  it("(3) manager 등록 후 세션 미인증 상태(mfaVerified=false)는 FORBIDDEN 차단된다", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "mgr-002", role: "manager", mfaEnabled: true, mfaVerified: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    await expect(caller.statusCheck()).rejects.toThrow(/2단계 인증\(MFA\)이 필요합니다/);
  });

  it("(4) manager 인증 세션(쿠키 또는 헤더) 통과 시 정상 호출된다", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "mgr-003", role: "manager", mfaEnabled: true, mfaVerified: true },
      req: { headers: { "x-test-enforce-mfa": "true", "x-test-mfa-verified": "true" } },
    } as any);

    const res = await caller.statusCheck();
    expect(res.role).toBe("manager");
  });

  it("(5) agent 역할은 MFA 미등록이어도 일반 프로시저를 정상 호출할 수 있다", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "agt-001", role: "agent", mfaEnabled: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    const res = await caller.statusCheck();
    expect(res.role).toBe("agent");
    expect(res.mfaSetupRequired).toBe(false);
  });

  it("(6) grace 유효 날짜 전에는 미등록 manager여도 차단 없이 mfaSetupRequired=true 로 통과한다", async () => {
    (ENV as any).mfaSetupGraceUntil = "2099-12-31";
    const caller = testRouter.createCaller({
      user: { openId: "mgr-004", role: "manager", mfaEnabled: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    const res = await caller.statusCheck();
    expect(res.role).toBe("manager");
    expect(res.mfaSetupRequired).toBe(true);
  });
});
