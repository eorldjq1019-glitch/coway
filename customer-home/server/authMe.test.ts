import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import { COOKIE_NAME } from "../shared/const.js";
import { sdk } from "./_core/sdk.js";
import { clearMemoryMfaStore } from "./db/userMfa.js";
import { upsertUser } from "./db.js";

const testUsers = new Map<string, any>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: () => ({
      doc: () => ({
        get: async () => ({ exists: false, data: () => undefined }),
        set: async () => {},
      }),
    }),
  },
}));

vi.mock("./db/sessions.js", () => ({
  isSessionValid: vi.fn(async () => true),
  createSessionDoc: vi.fn(async () => {}),
  touchSessionDoc: vi.fn(async () => {}),
  revokeSessionDoc: vi.fn(async () => {}),
}));

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db.js")>();
  return {
    ...actual,
    getUserByOpenId: vi.fn(async (openId: string) => testUsers.get(openId)),
    upsertUser: vi.fn(async (user: any) => {
      const existing = testUsers.get(user.openId) || {};
      testUsers.set(user.openId, { ...existing, ...user });
    }),
    createAuditLog: vi.fn(async () => {}),
  };
});

vi.mock("./firebaseToken.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken.js")>();
  return {
    ...actual,
    verifyFirebaseIdToken: vi.fn(async (token: string) => {
      if (token === "mock-firebase-token-manager") {
        return {
          user_id: "firebase-mgr-001",
          sub: "firebase-mgr-001",
          email: "fbmgr@coway.test",
          name: "FB Manager",
          auth_time: Math.floor(Date.now() / 1000),
        };
      }
      if (token === "mock-firebase-token-invalidated") {
        return {
          user_id: "firebase-invalidated-001",
          sub: "firebase-invalidated-001",
          email: "inv@coway.test",
          name: "Invalidated User",
          auth_time: 1000,
        };
      }
      return actual.verifyFirebaseIdToken(token);
    }),
  };
});

describe("auth.me Whitelist and Auth Path Security (FIX3-A)", () => {
  beforeEach(() => {
    clearMemoryMfaStore();
    testUsers.clear();
  });

  it("(1) auth.me 응답은 화이트리스트 필드만 포함하고 secretEnc, backupCodeHashes, cipherText 등 민감정보를 유출하지 않는다", async () => {
    const userWithSecrets = {
      id: "u_sec_001",
      openId: "sec-001",
      email: "sec@coway.test",
      name: "Security User",
      role: "manager" as const,
      avatarUrl: "https://example.com/avatar.png",
      createdAt: new Date("2026-09-01T00:00:00Z"),
      mfa: {
        secretEnc: { cipherText: "sensitive-cipher-text", iv: "iv-123", authTag: "tag-123" },
        backupCodeHashes: ["hash-one", "hash-two"],
        lastTotpCounter: 9999,
      },
      internalSecretKey: "do-not-leak-this-secret",
      mfaBackupRemaining: 2,
    };

    const caller = appRouter.createCaller({
      user: userWithSecrets,
      req: { headers: {}, cookies: {} },
      res: { cookie: () => {}, clearCookie: () => {} },
    } as any);

    const me = await caller.auth.me();
    expect(me).not.toBeNull();

    const jsonStr = JSON.stringify(me);
    expect(jsonStr).not.toContain("secretEnc");
    expect(jsonStr).not.toContain("backupCodeHashes");
    expect(jsonStr).not.toContain("cipherText");
    expect(jsonStr).not.toContain("internalSecretKey");
    expect(jsonStr).not.toContain("lastTotpCounter");

    expect(me).toEqual({
      authState: "ok",
      id: "u_sec_001",
      openId: "sec-001",
      email: "sec@coway.test",
      name: "Security User",
      role: "manager",
      avatarUrl: "https://example.com/avatar.png",
      createdAt: expect.any(Date),
      mfaEnabled: false,
      mfaVerified: false,
      mfaSetupRequired: true,
      mfaEnforced: false,
      backupCodesRemaining: 2,
      menuGrants: {
        dashboard: true,
        inbox: true,
        customers: true,
        insights: true,
        storeSite: true,
        products: true,
        growth: true,
        partnerLeads: true,
        partnerReferrals: true,
        partnerHub: true,
        partnerDashboard: true,
        overview: false,
        branches: false,
        approvals: false,
        system: false,
        pricingRules: false,
        legal: false,
        marketingConsents: false,
        auditLogs: false,
      },
    });
  });

  it("(2) Firebase Bearer 토큰 경로: ctx.user 직접 주입 없이 auth.me 호출 시 사용자를 해석하여 manager 미등록이면 mfaSetupRequired: true를 반환한다", async () => {
    await upsertUser({
      openId: "firebase-mgr-001",
      email: "fbmgr@coway.test",
      name: "FB Manager",
      role: "manager",
    });

    const caller = appRouter.createCaller({
      user: null, // ctx.user 직접 주입 금지, 실제 Bearer 경로
      req: {
        headers: {
          authorization: "Bearer mock-firebase-token-manager",
        },
        cookies: {},
      },
      res: { cookie: () => {}, clearCookie: () => {} },
    } as any);

    const me = await caller.auth.me();
    expect(me).not.toBeNull();
    expect(me?.openId).toBe("firebase-mgr-001");
    expect(me?.role).toBe("manager");
    expect(me?.mfaSetupRequired).toBe(true);
    expect(me?.mfaEnabled).toBe(false);
    expect(me?.mfaVerified).toBe(false);
  });

  it("(3) 13시간 전 세션은 auth.me.mfaVerified === false를 반환하여 클라이언트 재챌린지 화면을 띄울 수 있다", async () => {
    const thirteenHoursAgo = Date.now() - 13 * 60 * 60 * 1000;
    const expiredToken = await sdk.createSessionToken("mgr-13h", { mfaVerifiedAt: thirteenHoursAgo });

    const caller = appRouter.createCaller({
      user: { openId: "mgr-13h", role: "manager", sessionVersion: 1 },
      req: {
        headers: {
          cookie: `${COOKIE_NAME}=${expiredToken}`,
        },
        cookies: {},
      },
      res: { cookie: () => {}, clearCookie: () => {} },
    } as any);

    const me = await caller.auth.me();
    expect(me).not.toBeNull();
    expect(me?.mfaVerified).toBe(false);
  });

  it("(4) 12시간 이내의 신선한 세션은 auth.me.mfaVerified === true를 반환한다", async () => {
    const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
    const freshToken = await sdk.createSessionToken("mgr-fresh", { mfaVerifiedAt: fiveMinutesAgo });

    const caller = appRouter.createCaller({
      user: { openId: "mgr-fresh", role: "manager", sessionVersion: 1 },
      req: {
        headers: {
          cookie: `${COOKIE_NAME}=${freshToken}`,
        },
        cookies: {},
      },
      res: { cookie: () => {}, clearCookie: () => {} },
    } as any);

    const me = await caller.auth.me();
    expect(me).not.toBeNull();
    expect(me?.mfaVerified).toBe(true);
  });

  it("(5) 토큰이 아예 없으면 auth.me 는 null 을 반환한다", async () => {
    const caller = appRouter.createCaller({
      user: null,
      req: {
        headers: {},
        cookies: {},
      },
      res: { cookie: () => {}, clearCookie: () => {} },
    } as any);

    const me = await caller.auth.me();
    expect(me).toBeNull();
  });

  it("(6) 세션 무효화(sessionInvalidatedAt) 이후 토큰은 session_expired 를 반환하고 사용자 필드를 유출하지 않는다", async () => {
    await upsertUser({
      openId: "firebase-invalidated-001",
      email: "inv@coway.test",
      name: "Invalidated User",
      role: "president",
      sessionInvalidatedAt: 2000 * 1000,
    });

    const caller = appRouter.createCaller({
      user: null,
      req: {
        headers: {
          authorization: "Bearer mock-firebase-token-invalidated",
        },
        cookies: {},
      },
      res: { cookie: () => {}, clearCookie: () => {} },
    } as any);

    const me = await caller.auth.me();
    expect(me).toEqual({ authState: "session_expired" });
  });

  it("(7) 정상 요청 시 authState: 'ok' 와 role 이 그대로 반환된다", async () => {
    await upsertUser({
      openId: "firebase-mgr-001",
      email: "fbmgr@coway.test",
      name: "FB Manager",
      role: "manager",
    });

    const caller = appRouter.createCaller({
      user: null,
      req: {
        headers: {
          authorization: "Bearer mock-firebase-token-manager",
        },
        cookies: {},
      },
      res: { cookie: () => {}, clearCookie: () => {} },
    } as any);

    const me = await caller.auth.me();
    expect(me).not.toBeNull();
    expect(me?.authState).toBe("ok");
    expect(me?.role).toBe("manager");
  });
});

