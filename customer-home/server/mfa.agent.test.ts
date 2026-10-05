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

describe("SEC1: Agent MFA Required Tests", () => {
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

  it("(a) agent·MFA 미등록·유예일 지남 → 일반 보호 프로시저 호출이 FORBIDDEN + 메시지에 MFA_SETUP_REQUIRED", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "agt-001", role: "agent", mfaEnabled: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    await expect(caller.statusCheck()).rejects.toThrow(/MFA_SETUP_REQUIRED/);
  });

  it("(b) agent·MFA 등록·검증된 세션 → 통과", async () => {
    const validToken = await sdk.createSessionToken("agt-001", { mfaVerifiedAt: Date.now() });
    const caller = testRouter.createCaller({
      user: { openId: "agt-001", role: "agent", mfaEnabled: true },
      req: { headers: { "x-test-enforce-mfa": "true", cookie: `${COOKIE_NAME}=${validToken}` } },
    } as any);

    const res = await caller.statusCheck();
    expect(res.role).toBe("agent");
  });

  it("(c) agent·MFA 등록·미검증 → FORBIDDEN '2단계 인증(MFA)이 필요합니다.'", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "agt-001", role: "agent", mfaEnabled: true, mfaVerified: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    await expect(caller.statusCheck()).rejects.toThrow(/2단계 인증\(MFA\)이 필요합니다/);
  });

  it("(d) agent 가 securityMfa.enroll.start → FORBIDDEN 아님", async () => {
    const caller = testRouter.createCaller({
      user: { openId: `agt-enroll-${Date.now()}`, role: "agent", mfaEnabled: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    const res = await caller.securityMfa.enroll.start();
    expect(res.secret).toBeDefined();
    expect(res.backupCodes).toHaveLength(8);
  });

  it("(e) 고객/비직원 역할(rank 0)은 MFA 요구 없음(기존 동작 유지)", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "usr-guest-001", role: "pending", mfaEnabled: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    const res = await caller.statusCheck();
    expect(res.role).toBe("pending");
    expect(res.mfaSetupRequired).toBe(false);
  });

  it("(f) 유예일이 미래면 agent 미등록도 통과(기존 manager 와 동일)", async () => {
    (ENV as any).mfaSetupGraceUntil = "2099-12-31";
    const caller = testRouter.createCaller({
      user: { openId: "agt-grace-001", role: "agent", mfaEnabled: false },
      req: { headers: { "x-test-enforce-mfa": "true" } },
    } as any);

    const res = await caller.statusCheck();
    expect(res.role).toBe("agent");
    expect(res.mfaSetupRequired).toBe(true);
  });
});
