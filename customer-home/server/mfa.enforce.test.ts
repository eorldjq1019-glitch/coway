import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { router, firebaseAuthedProcedure } from "./_core/trpc.js";
import { ENV } from "./_core/env.js";
import { securityMfaRouter } from "./routers/securityMfa.js";
import { authRouter } from "./routers/misc.js";
import { clearMemoryMfaStore } from "./db/userMfa.js";
import { sdk } from "./_core/sdk.js";
import { COOKIE_NAME } from "../shared/const.js";

const revokedSids = new Set<string>();
vi.mock("./db/sessions.js", () => ({
  isSessionValid: vi.fn(async (_uid: string, sid: string) => !revokedSids.has(sid)),
  createSessionDoc: vi.fn(async () => {}),
  touchSessionDoc: vi.fn(async () => {}),
  revokeSessionDoc: vi.fn(async (_uid: string, sid: string) => { revokedSids.add(sid); }),
}));

vi.mock("./_core/firestore.js", () => {
  const tx = {
    get: vi.fn(async (ref: any) => {
      const id = ref?.id || ref;
      const { getUserMfa } = await import("./db/userMfa.js");
      const mfa = await getUserMfa(id);
      return { exists: Boolean(mfa), data: () => ({ mfa }) };
    }),
    update: vi.fn(async (ref: any, patch: any) => {
      const id = ref?.id || ref;
      const { getUserMfa } = await import("./db/userMfa.js");
      const mfa = await getUserMfa(id);
      if (mfa) {
        if (patch["mfa.backupCodeHashes"]) mfa.backupCodeHashes = [...patch["mfa.backupCodeHashes"]];
        if (patch["mfa.lastTotpCounter"] !== undefined) mfa.lastTotpCounter = patch["mfa.lastTotpCounter"];
        mfa.updatedAt = new Date();
      }
    }),
  };
  return {
    firestore: {
      collection: vi.fn(() => ({ doc: vi.fn((id: string) => ({ id, path: `users/${id}` })) })),
      runTransaction: vi.fn(async (cb: any) => cb(tx)),
    },
  };
});

const testRouter = router({
  statusCheck: firebaseAuthedProcedure.query(({ ctx }) => ({
    role: ctx.user?.role,
    mfaSetupRequired: (ctx as any).mfaSetupRequired ?? false,
  })),
  securityMfa: securityMfaRouter,
  auth: authRouter,
});

describe("M47b: MFA Enforcement & Promotion Guard", () => {
  let originalGrace: string;

  beforeEach(() => {
    clearMemoryMfaStore();
    revokedSids.clear();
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

  it("(4-a) [깨뜨려 확인] x-test-mfa-verified 헤더 전달 시 더 이상 우회되지 않고 FORBIDDEN 차단된다", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "mgr-003", role: "manager", mfaEnabled: true },
      req: { headers: { "x-test-enforce-mfa": "true", "x-test-mfa-verified": "true" } },
    } as any);

    await expect(caller.statusCheck()).rejects.toThrow(/2단계 인증\(MFA\)이 필요합니다/);
  });

  it("(4-b) [깨뜨려 확인] 위조 mfa_verified=true 쿠키는 무시되고 FORBIDDEN 차단된다", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "mgr-003", role: "manager", mfaEnabled: true },
      req: {
        headers: { "x-test-enforce-mfa": "true", cookie: "mfa_verified=true" },
        cookies: { mfa_verified: "true" },
      },
    } as any);

    await expect(caller.statusCheck()).rejects.toThrow(/2단계 인증\(MFA\)이 필요합니다/);
  });

  it("(4-c) 서명 세션에 mfaVerifiedAt 있으면 통과하고, 다른 openId의 세션이면 FORBIDDEN 거부된다", async () => {
    // 1) 정상: 본인 openId의 서명 세션 + mfaVerifiedAt
    const validToken = await sdk.createSessionToken("mgr-003", { mfaVerifiedAt: Date.now() });
    const callerValid = testRouter.createCaller({
      user: { openId: "mgr-003", role: "manager", mfaEnabled: true },
      req: { headers: { "x-test-enforce-mfa": "true", cookie: `${COOKIE_NAME}=${validToken}` } },
    } as any);

    const res = await callerValid.statusCheck();
    expect(res.role).toBe("manager");

    // 2) 비정상: 타인의 서명 세션
    const otherToken = await sdk.createSessionToken("other-open-id", { mfaVerifiedAt: Date.now() });
    const callerOther = testRouter.createCaller({
      user: { openId: "mgr-003", role: "manager", mfaEnabled: true },
      req: { headers: { "x-test-enforce-mfa": "true", cookie: `${COOKIE_NAME}=${otherToken}` } },
    } as any);

    await expect(callerOther.statusCheck()).rejects.toThrow(/2단계 인증\(MFA\)이 필요합니다/);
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
    const caller = testRouter.createCaller({ user: { openId: "mgr-004", role: "manager", mfaEnabled: false }, req: { headers: { "x-test-enforce-mfa": "true" } } } as any);
    const res = await caller.statusCheck();
    expect(res.role).toBe("manager");
    expect(res.mfaSetupRequired).toBe(true);
  });

  it("(7) [깨뜨려 확인] super_admin 미등록 시 예외 없이 FORBIDDEN MFA_SETUP_REQUIRED 차단된다", async () => {
    const caller = testRouter.createCaller({ user: { openId: "super-001", role: "super_admin", mfaEnabled: false }, req: { headers: { "x-test-enforce-mfa": "true" } } } as any);
    await expect(caller.statusCheck()).rejects.toThrow(/MFA_SETUP_REQUIRED/);
  });

  it("(8) 폐기된 sid 세션은 validateSessionLiveness 실패로 MFA 미인증 처리된다", async () => {
    const sid = "revoked-sid-123";
    revokedSids.add(sid);
    const revokedToken = await sdk.createSessionToken("mgr-003", { sid, mfaVerifiedAt: Date.now() });
    const caller = testRouter.createCaller({ user: { openId: "mgr-003", role: "manager", mfaEnabled: true, sessionVersion: 1 }, req: { headers: { "x-test-enforce-mfa": "true", cookie: `${COOKIE_NAME}=${revokedToken}` } } } as any);
    await expect(caller.statusCheck()).rejects.toThrow(/2단계 인증\(MFA\)이 필요합니다/);
  });

  it("(9) mfaVerifiedAt이 12시간 초과(13시간 전)인 세션은 재챌린지 거부된다", async () => {
    const thirteenHoursAgo = Date.now() - 13 * 60 * 60 * 1000;
    const expiredToken = await sdk.createSessionToken("mgr-003", { mfaVerifiedAt: thirteenHoursAgo });
    const caller = testRouter.createCaller({ user: { openId: "mgr-003", role: "manager", mfaEnabled: true, sessionVersion: 1 }, req: { headers: { "x-test-enforce-mfa": "true", cookie: `${COOKIE_NAME}=${expiredToken}` } } } as any);
    await expect(caller.statusCheck()).rejects.toThrow(/2단계 인증\(MFA\)이 필요합니다/);
  });

  it("(10) 미등록 manager 호출 시 auth.me는 mfaSetupRequired: true를 반환한다", async () => {
    const caller = testRouter.createCaller({ user: { openId: `mgr-me-${Date.now()}`, role: "manager" }, req: { headers: { "x-test-enforce-mfa": "true" } } } as any);
    const me = await caller.auth.me();
    expect(me.mfaSetupRequired).toBe(true);
    expect(me.mfaEnabled).toBe(false);
  });
});
