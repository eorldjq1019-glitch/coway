import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import { COOKIE_NAME } from "../shared/const.js";
import type { TrpcContext } from "./_core/context.js";
import { verifyFirebaseIdToken } from "./firebaseToken.js";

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

vi.mock("./_core/firestore.js", () => {
  const makeDocRef = (id: string) => {
    const snap = {
      id,
      exists: true,
      data: () => userDocData,
    };
    return {
      id,
      get: vi.fn(async () => snap),
      update: vi.fn(async (patch: any) => {
        userDocUpdateSpy(patch);
        userDocData = { ...userDocData, ...patch };
      }),
    };
  };

  return {
    firestore: {
      collection: vi.fn((_colName: string) => ({
        doc: vi.fn((id: string) => makeDocRef(id)),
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
    vi.mocked(verifyFirebaseIdToken).mockRejectedValueOnce(new Error("invalid token"));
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
});
