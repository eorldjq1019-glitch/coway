import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { appRouter } from "./routers.js";
import { clearMemoryMfaStore } from "./db/userMfa.js";
import { errors as joseErrors } from "jose";
import { TRPCError } from "@trpc/server";
import { ENV } from "./_core/env.js";
import { FirebaseTokenInvalidError } from "./firebaseToken.js";

const testUsers = new Map<string, any>();
let firestoreError: Error | null = null;
let tokenVerifyError: Error | null = null;
let mockClaimsOverride: any = null;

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
    getUserByOpenId: vi.fn(async (openId: string) => {
      if (firestoreError) throw firestoreError;
      return testUsers.get(openId);
    }),
    upsertUser: vi.fn(async (user: any) => {
      if (firestoreError) throw firestoreError;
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
      if (tokenVerifyError) throw tokenVerifyError;
      if (mockClaimsOverride) return mockClaimsOverride;
      return actual.verifyFirebaseIdToken(token);
    }),
  };
});

vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});


function createCallerWithBearer(token: string) {
  return appRouter.createCaller({
    user: null,
    req: {
      headers: { authorization: `Bearer ${token}` },
      cookies: {},
    },
    res: { cookie: () => {}, clearCookie: () => {} },
  } as any);
}

describe("AUTHFIX4: 서버 장애를 세션 만료로 바꾸지 않기", () => {
  beforeEach(() => {
    clearMemoryMfaStore();
    testUsers.clear();
    firestoreError = null;
    tokenVerifyError = null;
    mockClaimsOverride = null;
  });

  afterEach(() => {
    firestoreError = null;
    tokenVerifyError = null;
    mockClaimsOverride = null;
  });

  it("(1) FIREBASE_PROJECT_ID 설정 누락 시 session_expired 가 아니라 INTERNAL_SERVER_ERROR 를 던진다", async () => {
    const originalProjectId = ENV.firebaseProjectId;
    try {
      ENV.firebaseProjectId = "";
      const caller = createCallerWithBearer("token-any");
      await expect(caller.auth.me()).rejects.toMatchObject({
        code: "INTERNAL_SERVER_ERROR",
        message: "로그인 확인 중 서버에 잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요.",
      });
    } finally {
      ENV.firebaseProjectId = originalProjectId;
    }
  });

  it("(2) JWKS 공개키 네트워크 실패 시 session_expired 가 아니라 INTERNAL_SERVER_ERROR 를 던진다", async () => {
    tokenVerifyError = new TypeError("fetch failed");
    const caller = createCallerWithBearer("token-any");
    await expect(caller.auth.me()).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
      message: "로그인 확인 중 서버에 잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요.",
    });
  });

  it("(2-1) 일반 인프라 오류 메시지에 invalid token 문구가 포함되어도 session_expired 가 아니라 INTERNAL_SERVER_ERROR 를 던진다", async () => {
    for (const msg of ["upstream returned invalid token cache", "token is invalid in redis"]) {
      tokenVerifyError = new Error(msg);
      const caller = createCallerWithBearer("token-any");
      await expect(caller.auth.me()).rejects.toMatchObject({
        code: "INTERNAL_SERVER_ERROR",
        message: "로그인 확인 중 서버에 잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요.",
      });
    }
  });

  it("(3) 정상 토큰이지만 Firestore 조회 장애 시 session_expired 가 아니라 INTERNAL_SERVER_ERROR 를 던진다", async () => {
    mockClaimsOverride = {
      user_id: "u-normal-1",
      sub: "u-normal-1",
      email: "normal@test.com",
      auth_time: 1000,
    };
    firestoreError = new Error("Firestore 14 UNAVAILABLE: backend service is down");
    const caller = createCallerWithBearer("token-normal");
    await expect(caller.auth.me()).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
      message: "로그인 확인 중 서버에 잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요.",
    });
  });

  it("(4) 만료 토큰 및 서명 불일치 토큰은 session_expired 를 그대로 반환한다", async () => {
    tokenVerifyError = new FirebaseTokenInvalidError(
      "Token expired",
      new joseErrors.JWTExpired("jwt expired", {} as any)
    );
    let caller = createCallerWithBearer("token-expired");
    let res = await caller.auth.me();
    expect(res).toEqual({ authState: "session_expired" });

    tokenVerifyError = new FirebaseTokenInvalidError(
      "Signature verification failed",
      new joseErrors.JWSSignatureVerificationFailed()
    );
    caller = createCallerWithBearer("token-bad-sig");
    res = await caller.auth.me();
    expect(res).toEqual({ authState: "session_expired" });
  });

  it("(5) 세션 무효화(sessionInvalidatedAt) 이후 토큰은 session_expired 를 그대로 반환한다", async () => {
    mockClaimsOverride = {
      user_id: "u-inv-001",
      sub: "u-inv-001",
      email: "inv@test.com",
      auth_time: 1000,
    };
    testUsers.set("u-inv-001", {
      id: "u-inv-001",
      openId: "u-inv-001",
      role: "agent",
      sessionInvalidatedAt: 2000 * 1000,
    });
    const caller = createCallerWithBearer("token-inv");
    const res = await caller.auth.me();
    expect(res).toEqual({ authState: "session_expired" });
  });

  it("(6) INTERNAL 오류 메시지에 프로젝트 ID 및 스택이 노출되지 않으며, 다른 tRPC 절차도 INTERNAL 을 던진다", async () => {
    const originalProjectId = ENV.firebaseProjectId;
    try {
      ENV.firebaseProjectId = "";
      const caller = createCallerWithBearer("token-leak-check");
      let caughtError: any = null;
      try {
        await caller.auth.me();
      } catch (e) {
        caughtError = e;
      }
      expect(caughtError).toBeInstanceOf(TRPCError);
      expect(caughtError?.code).toBe("INTERNAL_SERVER_ERROR");
      expect(caughtError?.message).toBe(
        "로그인 확인 중 서버에 잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요."
      );
      expect(caughtError?.message).not.toContain("FIREBASE_PROJECT_ID");
      expect(caughtError?.message).not.toContain("Error:");
      expect(caughtError?.message).not.toContain("at ");
    } finally {
      ENV.firebaseProjectId = originalProjectId;
    }

    mockClaimsOverride = {
      user_id: "u-normal-2",
      sub: "u-normal-2",
      email: "normal2@test.com",
      auth_time: 1000,
    };
    firestoreError = new Error("Firestore down");
    const caller = createCallerWithBearer("token-protected-route");
    await expect(caller.leadInbox.list({})).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
      message: "로그인 확인 중 서버에 잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요.",
    });
  });
});
