import { describe, it, expect, vi, beforeEach, beforeAll, afterAll, afterEach } from "vitest";
import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { registerPasswordLoginRoute } from "./_core/passwordLoginRoute.js";
import {
  resetAuthLocksForTests,
  getLockDocForTests,
  lockDocId,
  pwSubject,
} from "./authLock.js";
import { assertRateLimit } from "./rateLimit.js";

const {
  mockCreateCustomToken,
  mockGetUserByEmail,
  mockUpdateUser,
  mockRevokeRefreshTokens,
  mockCreateAuditLog,
  mockBumpSessionVersion,
  mockCreateToken,
  mockCaptureServerError,
} = vi.hoisted(() => ({
  mockCreateCustomToken: vi.fn(async (uid: string) => `mock-token-${uid}`),
  mockGetUserByEmail: vi.fn(async (email: string) => ({ uid: "uid-x", email })),
  mockUpdateUser: vi.fn(async () => ({})),
  mockRevokeRefreshTokens: vi.fn(async () => ({})),
  mockCreateAuditLog: vi.fn(async () => ({})),
  mockBumpSessionVersion: vi.fn(async () => ({})),
  mockCreateToken: vi.fn(),
  mockCaptureServerError: vi.fn(),
}));

vi.mock("firebase-admin/auth", () => ({
  getAuth: vi.fn(() => ({
    createCustomToken: mockCreateCustomToken,
    getUserByEmail: mockGetUserByEmail,
    updateUser: mockUpdateUser,
    revokeRefreshTokens: mockRevokeRefreshTokens,
  })),
}));

vi.mock("firebase-admin/app-check", () => ({
  getAppCheck: () => ({ createToken: mockCreateToken }),
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: mockCaptureServerError,
}));

vi.mock("./db.js", () => ({
  createAuditLog: mockCreateAuditLog,
}));

vi.mock("./db/admin.users.js", () => ({
  bumpSessionVersion: mockBumpSessionVersion,
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn(async () => {}),
}));

describe("POST /api/auth/password-login (server/passwordLoginRoute.test.ts)", () => {
  let server: Server | null = null;
  let baseUrl = "";
  const originalFetch = globalThis.fetch;

  let identityResponseBody: any = { localId: "uid-ok" };
  let identityResponseStatus = 200;
  let identityShouldThrow = false;
  let identityFetchCount = 0;
  let lastIdentityFetchOptions: any = null;

  beforeAll(async () => {
    process.env.VITE_FIREBASE_API_KEY = "test-key";
    const app = express();
    registerPasswordLoginRoute(app);
    server = app.listen(0);
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
      server = null;
    }
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    delete process.env.VITE_FIREBASE_APP_ID;
  });

  beforeEach(() => {
    resetAuthLocksForTests();
    process.env.VITE_FIREBASE_API_KEY = "test-key";
    identityResponseBody = { localId: "uid-ok" };
    identityResponseStatus = 200;
    identityShouldThrow = false;
    identityFetchCount = 0;
    lastIdentityFetchOptions = null;
    mockCreateCustomToken.mockClear();
    mockGetUserByEmail.mockClear();
    mockUpdateUser.mockClear();
    mockRevokeRefreshTokens.mockClear();
    mockCreateAuditLog.mockClear();
    mockBumpSessionVersion.mockClear();
    mockCreateToken.mockClear();
    mockCaptureServerError.mockClear();

    vi.stubGlobal("fetch", vi.fn(async (url: any, options: any) => {
      const urlStr = String(url);
      if (urlStr.includes("identitytoolkit.googleapis.com")) {
        identityFetchCount++;
        lastIdentityFetchOptions = options;
        if (identityShouldThrow) {
          throw new Error("identitytoolkit network failure");
        }
        return new Response(JSON.stringify(identityResponseBody), {
          status: identityResponseStatus,
          headers: { "Content-Type": "application/json" },
        });
      }
      return originalFetch(url, options);
    }));
  });

  it("1. 틀린 비밀번호(INVALID_LOGIN_CREDENTIALS)와 없는 이메일(EMAIL_NOT_FOUND) 응답이 둘 다 401, 동일한 message", async () => {
    identityResponseStatus = 400;
    identityResponseBody = { error: { message: "INVALID_LOGIN_CREDENTIALS" } };

    const res1 = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "user1@coway.test", password: "secret-password-1" }),
    });
    expect(res1.status).toBe(401);
    const body1 = await res1.json();
    expect(body1).toEqual({
      error: "INVALID_CREDENTIALS",
      message: "이메일 또는 비밀번호가 올바르지 않습니다.",
    });

    identityResponseBody = { error: { message: "EMAIL_NOT_FOUND : Cannot find user" } };
    const res2 = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "user2@coway.test", password: "secret-password-2" }),
    });
    expect(res2.status).toBe(401);
    const body2 = await res2.json();
    expect(body2).toEqual({
      error: "INVALID_CREDENTIALS",
      message: "이메일 또는 비밀번호가 올바르지 않습니다.",
    });
  });

  it("2. 같은 이메일로 5회 틀리면 5번째 429(5분), 6번째 성공 요청도 429 & identitytoolkit fetch 증가 안함", async () => {
    identityResponseStatus = 400;
    identityResponseBody = { error: { message: "INVALID_LOGIN_CREDENTIALS" } };

    for (let i = 1; i <= 4; i++) {
      const res = await fetch(`${baseUrl}/api/auth/password-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "fail5@coway.test", password: `pw-${i}` }),
      });
      expect(res.status).toBe(401);
    }

    const res5 = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "fail5@coway.test", password: "pw-5" }),
    });
    expect(res5.status).toBe(429);
    const body5 = await res5.json();
    expect(body5.error).toBe("LOCKED");
    expect(body5.message).toContain("5분");
    expect(identityFetchCount).toBe(5);

    // 6번째로 성공 응답 준비
    identityResponseStatus = 200;
    identityResponseBody = { localId: "uid-fail5" };

    const res6 = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "fail5@coway.test", password: "pw-6" }),
    });
    expect(res6.status).toBe(429);
    expect(identityFetchCount).toBe(5);
    expect(mockCreateCustomToken).toHaveBeenCalledTimes(0);
  });

  it("3. USER_DISABLED → 403, 잠금 문서 null 또는 fails === 0", async () => {
    identityResponseStatus = 400;
    identityResponseBody = { error: { message: "USER_DISABLED" } };

    const subject = pwSubject("disabled@coway.test");
    const res = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "disabled@coway.test", password: "pw" }),
    });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body).toEqual({
      error: "USER_DISABLED",
      message: "사용이 중지된 계정입니다. 관리자에게 문의하세요.",
    });

    const doc = getLockDocForTests(lockDocId("pw", subject));
    expect(doc == null || doc.fails === 0).toBe(true);
  });

  it("4. 성공({ localId: 'uid-ok' }) → 200, body.customToken 모의 값, createCustomToken('uid-ok') 1회, 잠금 문서 null", async () => {
    identityResponseStatus = 200;
    identityResponseBody = { localId: "uid-ok" };

    const subject = pwSubject("ok@coway.test");
    const res = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "ok@coway.test", password: "correct-pw" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.customToken).toBe("mock-token-uid-ok");
    expect(mockCreateCustomToken).toHaveBeenCalledWith("uid-ok");

    const doc = getLockDocForTests(lockDocId("pw", subject));
    expect(doc).toBeNull();
  });

  it("5. 4단계: 틀림 5회 후 stage 3, fails 4로 만든 뒤 1회 틀림 → 429(관리자에게 문의), updateUser 등 1회 호출, openId === 'uid-x'", async () => {
    identityResponseStatus = 400;
    identityResponseBody = { error: { message: "INVALID_LOGIN_CREDENTIALS" } };
    const email = "stage4@coway.test";
    const subject = pwSubject(email);
    const id = lockDocId("pw", subject);

    for (let i = 0; i < 5; i++) {
      await fetch(`${baseUrl}/api/auth/password-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: `pw-${i}` }),
      });
    }

    const doc = getLockDocForTests(id);
    expect(doc).not.toBeNull();
    if (doc) {
      doc.stage = 3;
      doc.lockedUntil = null;
      doc.fails = 4;
    }

    const resFinal = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "pw-final" }),
    });

    expect(resFinal.status).toBe(429);
    const bodyFinal = await resFinal.json();
    expect(bodyFinal.error).toBe("LOCKED");
    expect(bodyFinal.message).toContain("관리자에게 문의");

    expect(mockGetUserByEmail).toHaveBeenCalledWith(subject);
    expect(mockUpdateUser).toHaveBeenCalledWith("uid-x", { disabled: true });
    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith("uid-x");
    expect(mockBumpSessionVersion).toHaveBeenCalledWith("uid-x");

    const updatedDoc = getLockDocForTests(id);
    expect(updatedDoc?.openId).toBe("uid-x");
  });

  it("6. 비밀번호 누락·이메일 255자 → 400, identitytoolkit fetch 0회", async () => {
    const res1 = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "valid@coway.test" }),
    });
    expect(res1.status).toBe(400);

    const longEmail = "a".repeat(246) + "@test.com"; // 255 chars
    const res2 = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: longEmail, password: "pw" }),
    });
    expect(res2.status).toBe(400);
    expect(identityFetchCount).toBe(0);
  });

  it("7. VITE_FIREBASE_API_KEY 지우면 503, 잠금 문서 생성 0건", async () => {
    delete process.env.VITE_FIREBASE_API_KEY;

    const subject = pwSubject("noapi@coway.test");
    const res = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "noapi@coway.test", password: "pw" }),
    });
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error).toBe("CONFIG");
    expect(getLockDocForTests(lockDocId("pw", subject))).toBeNull();

    process.env.VITE_FIREBASE_API_KEY = "test-key";
  });

  it("8. identitytoolkit fetch 가 throw → 502, 잠금 문서 fails === 0 또는 null(차감 환불)", async () => {
    identityShouldThrow = true;

    const subject = pwSubject("throw@coway.test");
    const res = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "throw@coway.test", password: "pw" }),
    });
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.error).toBe("AUTH_UPSTREAM");

    const doc = getLockDocForTests(lockDocId("pw", subject));
    expect(doc == null || doc.fails === 0).toBe(true);
  });

  it("9. 응답 본문 어디에도 보낸 비밀번호 문자열이 없다", async () => {
    identityResponseStatus = 400;
    identityResponseBody = { error: { message: "INVALID_LOGIN_CREDENTIALS" } };
    const secretPw = "very-secret-password-xyz-987";

    const res = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "secret@coway.test", password: secretPw }),
    });
    const text = await res.text();
    expect(text).not.toContain(secretPw);
  });

  it("10. assertRateLimit reject(redis down) → 502 AUTH_UPSTREAM, identitytoolkit fetch 0회", async () => {
    vi.mocked(assertRateLimit).mockRejectedValueOnce(new Error("redis down"));
    const res = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "rate-down@coway.test", password: "pw" }),
    });
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.error).toBe("AUTH_UPSTREAM");
    expect(identityFetchCount).toBe(0);
  }, 5000);

  it("11. process.env.VITE_FIREBASE_APP_ID = '1:111:web:abc', mockCreateToken 성공 → mockCreateToken 1회, fetch headers 에 AppCheck 및 Content-Type", async () => {
    process.env.VITE_FIREBASE_APP_ID = "1:111:web:abc";
    mockCreateToken.mockResolvedValueOnce({ token: "ac-token", ttlMillis: 3600000 });
    identityResponseStatus = 200;
    identityResponseBody = { localId: "uid-ok" };

    const res = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "appcheck-ok@coway.test", password: "correct-pw" }),
    });
    expect(res.status).toBe(200);
    expect(mockCreateToken).toHaveBeenCalledTimes(1);
    expect(mockCreateToken).toHaveBeenCalledWith("1:111:web:abc");
    expect(lastIdentityFetchOptions?.headers).toBeDefined();
    expect(lastIdentityFetchOptions.headers["X-Firebase-AppCheck"]).toBe("ac-token");
    expect(lastIdentityFetchOptions.headers["Content-Type"]).toBe("application/json");
  });

  it("12. 같은 appId, mockCreateToken 실패(down) → fetch 여전히 1회, X-Firebase-AppCheck 없고, captureServerError 호출, 응답 200", async () => {
    process.env.VITE_FIREBASE_APP_ID = "1:111:web:abc";
    mockCreateToken.mockRejectedValueOnce(new Error("appcheck down"));
    identityResponseStatus = 200;
    identityResponseBody = { localId: "uid-ok" };

    const res = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "appcheck-err@coway.test", password: "correct-pw" }),
    });
    expect(res.status).toBe(200);
    expect(identityFetchCount).toBe(1);
    expect(lastIdentityFetchOptions.headers["X-Firebase-AppCheck"]).toBeUndefined();
    expect(mockCaptureServerError).toHaveBeenCalledWith(
      expect.any(Error),
      { stage: "auth.passwordLogin.appCheck" }
    );
  });

  it("13. VITE_FIREBASE_APP_ID 없음 → mockCreateToken 0회, fetch headers 에 X-Firebase-AppCheck 없음", async () => {
    delete process.env.VITE_FIREBASE_APP_ID;
    identityResponseStatus = 200;
    identityResponseBody = { localId: "uid-ok" };

    const res = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "no-appid@coway.test", password: "correct-pw" }),
    });
    expect(res.status).toBe(200);
    expect(mockCreateToken).toHaveBeenCalledTimes(0);
    expect(lastIdentityFetchOptions.headers["X-Firebase-AppCheck"]).toBeUndefined();
  });

  it("app-check 불러오기·토큰 발급이 실패해도 로그인은 헤더 없이 진행", async () => {
    process.env.VITE_FIREBASE_APP_ID = "1:111:web:abc";
    mockCreateToken.mockRejectedValueOnce(new Error("app-check failed"));
    identityResponseStatus = 200;
    identityResponseBody = { localId: "uid-ok" };

    const res = await fetch(`${baseUrl}/api/auth/password-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "appcheck-fallback@coway.test", password: "correct-pw" }),
    });
    expect(res.status).toBe(200);
    expect(lastIdentityFetchOptions?.headers).toBeDefined();
    expect(lastIdentityFetchOptions.headers["X-Firebase-AppCheck"]).toBeUndefined();
  });
});
