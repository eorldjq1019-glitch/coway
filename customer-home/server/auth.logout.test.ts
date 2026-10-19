import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "./routers.js";
import { COOKIE_NAME } from "../shared/const.js";
import type { TrpcContext } from "./_core/context.js";
import { verifyFirebaseIdToken, FirebaseTokenInvalidError } from "./firebaseToken.js";
import { bumpSessionVersion } from "./db/admin.users.js";

type CookieCall = {
  name: string;
  options: Record<string, unknown>;
};

const userDocUpdateSpy = vi.fn();
let userDocData: any = { sessionVersion: 1 };

vi.mock("./firebaseToken.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken.js")>();
  return {
    ...actual,
    verifyFirebaseIdToken: vi.fn(),
  };
});

vi.mock("./db/admin.users.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/admin.users.js")>();
  return {
    ...actual,
    bumpSessionVersion: vi.fn(actual.bumpSessionVersion),
  };
});

vi.mock("./_core/firestore.js", () => {
  const makeDocRef = (colName: string, id: string) => {
    const snap = {
      id,
      exists: true,
      data: () => userDocData,
    };
    return {
      id,
      get: vi.fn(async () => snap),
      update: vi.fn(async (patch: any) => {
        if (colName === "users") {
          userDocUpdateSpy(patch);
          userDocData = { ...userDocData, ...patch };
        }
      }),
    };
  };

  return {
    firestore: {
      collection: vi.fn((colName: string) => ({
        doc: vi.fn((id: string) => makeDocRef(colName, id)),
        where: vi.fn(() => ({
          limit: vi.fn(() => ({
            get: vi.fn(async () => ({ empty: true, docs: [] })),
          })),
        })),
      })),
    },
  };
});

function createAuthContext(openId = "test-user-001"): { ctx: TrpcContext; clearedCookies: CookieCall[] } {
  const clearedCookies: CookieCall[] = [];

  const user: any = {
    id: `u_${openId}`,
    openId,
    email: `${openId}@coway.test`,
    name: "Test User",
    loginMethod: "manus",
    role: "agent",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const ctx: TrpcContext = {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: (name: string, options: Record<string, unknown>) => {
        clearedCookies.push({ name, options });
      },
    } as TrpcContext["res"],
  };

  return { ctx, clearedCookies };
}

describe("auth.logout", () => {
  beforeEach(() => {
    userDocUpdateSpy.mockClear();
    userDocData = { sessionVersion: 1 };
  });

  it("(a) 미인증 사용자가 logout 호출 시 UNAUTHORIZED 에러 코드 반환 및 update 0회", async () => {
    const caller = appRouter.createCaller({
      user: null,
      req: { protocol: "https", headers: {} },
      res: { clearCookie: vi.fn() },
    } as any);

    await expect(caller.auth.logout()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(userDocUpdateSpy).toHaveBeenCalledTimes(0);
  });

  it("(b) 정상 인증 사용자 로그아웃 시 update 1회 (sessionVersion: 2와 sessionInvalidatedAt 포함) 및 쿠키 삭제", async () => {
    const { ctx, clearedCookies } = createAuthContext("agent-user-99");
    const caller = appRouter.createCaller(ctx);

    const result = await caller.auth.logout();

    expect(result).toEqual({ success: true });
    expect(userDocUpdateSpy).toHaveBeenCalledTimes(1);
    expect(userDocUpdateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionVersion: 2,
        sessionInvalidatedAt: expect.anything(),
      })
    );
    expect(clearedCookies).toHaveLength(1);
    expect(clearedCookies[0]?.name).toBe(COOKIE_NAME);
    expect(clearedCookies[0]?.options).toMatchObject({
      maxAge: -1,
      secure: true,
      sameSite: "lax",
      httpOnly: true,
      path: "/",
    });
  });

  it("(c) 인증 해석 예외(verifyFirebaseIdToken reject) 시 UNAUTHORIZED 에러 및 update 0회", async () => {
    vi.mocked(verifyFirebaseIdToken).mockRejectedValueOnce(
      new FirebaseTokenInvalidError("Invalid Firebase ID token")
    );
    const caller = appRouter.createCaller({
      user: null,
      req: { protocol: "https", headers: { authorization: "Bearer invalid-token" } },
      res: { clearCookie: vi.fn() },
    } as any);

    await expect(caller.auth.logout()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(userDocUpdateSpy).toHaveBeenCalledTimes(0);
  });

  it("(c2) 일반 서버 오류(jwks fetch failed) 시 INTERNAL_SERVER_ERROR 로 거부되고 update 0회", async () => {
    vi.mocked(verifyFirebaseIdToken).mockRejectedValueOnce(new Error("jwks fetch failed"));
    const caller = appRouter.createCaller({
      user: null,
      req: { protocol: "https", headers: { authorization: "Bearer broken-token" } },
      res: { clearCookie: vi.fn() },
    } as any);

    await expect(caller.auth.logout()).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
    expect(userDocUpdateSpy).toHaveBeenCalledTimes(0);
  });


  it("(d) bumpSessionVersion이 NOT_FOUND를 던져도 쿠키 삭제 및 success 반환", async () => {
    vi.mocked(bumpSessionVersion).mockRejectedValueOnce(
      new TRPCError({ code: "NOT_FOUND", message: "세션을 무효화할 사용자를 찾을 수 없습니다." })
    );
    const { ctx, clearedCookies } = createAuthContext("deleted-user-01");
    const caller = appRouter.createCaller(ctx);

    const result = await caller.auth.logout();
    expect(result).toEqual({ success: true });
    expect(clearedCookies).toHaveLength(1);
    expect(clearedCookies[0]?.name).toBe(COOKIE_NAME);
  });

  it("(e) 다른 오류(INTERNAL_SERVER_ERROR)는 전파", async () => {
    vi.mocked(bumpSessionVersion).mockRejectedValueOnce(
      new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "db crash" })
    );
    const { ctx } = createAuthContext("error-user-01");
    const caller = appRouter.createCaller(ctx);

    await expect(caller.auth.logout()).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
  });
});
