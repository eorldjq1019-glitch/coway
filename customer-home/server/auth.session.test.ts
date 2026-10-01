import { describe, it, expect, vi, beforeEach } from "vitest";

let mockClaims: any = null;
vi.mock("./firebaseToken.js", () => ({
  verifyFirebaseIdToken: vi.fn(async () => {
    if (!mockClaims) throw new Error("Invalid token");
    return mockClaims;
  }),
  getBearerToken: vi.fn((req: any) => {
    const auth = req?.headers?.authorization;
    return auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  }),
}));

const userStore = new Map<string, any>();
export const updateSpy = vi.fn();

const makeDocRef = (id: string) => ({
  id,
  get: async () => ({
    exists: userStore.has(id),
    data: () => userStore.get(id),
    ref: makeDocRef(id),
  }),
  update: async (patch: any) => {
    updateSpy(patch);
    const cur = userStore.get(id) || {};
    userStore.set(id, { ...cur, ...patch });
  },
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => {
      if (col !== "users") return {} as any;
      return {
        doc: (id: string) => makeDocRef(id),
        where: (_f: string, _o: string, val: string) => {
          const queryResult = async () => {
            const found = userStore.get(val);
            if (!found) return { empty: true, docs: [] };
            return { empty: false, docs: [{ id: val, ref: makeDocRef(val), data: () => found }] };
          };
          return { limit: () => ({ get: queryResult }), get: queryResult };
        },
      };
    },
  },
}));

import { resolveFirebaseUserFromToken } from "./_core/firebaseAuth.js";
import { bumpSessionVersion } from "./db/admin.users.js";

describe("COWAY-FIX-B (1) Auth Session Invalidation & Role Revocation", () => {
  beforeEach(() => {
    userStore.clear();
    updateSpy.mockClear();
    mockClaims = null;
  });

  it("퇴사자(resigned) 토큰은 UNAUTHORIZED 에러를 발생시킨다", async () => {
    userStore.set("resigned-user-1", { id: "resigned-user-1", openId: "resigned-user-1", role: "resigned", name: "퇴사자" });
    mockClaims = { user_id: "resigned-user-1", auth_time: Math.floor(Date.now() / 1000) };
    await expect(resolveFirebaseUserFromToken("token-1")).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("권한회수(revoked) 토큰은 UNAUTHORIZED 에러를 발생시킨다", async () => {
    userStore.set("revoked-user-1", { id: "revoked-user-1", openId: "revoked-user-1", role: "revoked", name: "회수자" });
    mockClaims = { user_id: "revoked-user-1", auth_time: Math.floor(Date.now() / 1000) };
    await expect(resolveFirebaseUserFromToken("token-2")).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("실제 bumpSessionVersion 호출 시 sessionVersion과 sessionInvalidatedAt 인자를 정확히 갱신하며, forceLogout 후 이전 토큰은 401 차단된다", async () => {
    const loginTimeSec = 1700000000;
    userStore.set("user-active", {
      id: "user-active", openId: "user-active", role: "agent", name: "활동직원", sessionVersion: 1, sessionInvalidatedAt: null,
    });
    mockClaims = { user_id: "user-active", auth_time: loginTimeSec };

    const validUser = await resolveFirebaseUserFromToken("token-active");
    expect(validUser.openId).toBe("user-active");

    const nextVer = await bumpSessionVersion("user-active");
    expect(nextVer).toBe(2);

    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ sessionVersion: 2, sessionInvalidatedAt: expect.any(Number) })
    );
    const updateArg = updateSpy.mock.calls[0][0];
    expect(typeof updateArg.sessionInvalidatedAt).toBe("number");
    expect(updateArg.sessionInvalidatedAt).toBeGreaterThan(loginTimeSec * 1000);

    await expect(resolveFirebaseUserFromToken("token-active")).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("forceLogout 이후 새 로그인(auth_time > sessionInvalidatedAt)은 정상 인증(200)된다", async () => {
    userStore.set("user-reauth", {
      id: "user-reauth", openId: "user-reauth", role: "agent", sessionVersion: 1, sessionInvalidatedAt: null,
    });

    await bumpSessionVersion("user-reauth");
    const userAfterLogout = userStore.get("user-reauth");
    const invalidatedAtMs = userAfterLogout.sessionInvalidatedAt;
    expect(typeof invalidatedAtMs).toBe("number");

    mockClaims = { user_id: "user-reauth", auth_time: Math.floor(invalidatedAtMs / 1000) + 10 };
    const reauthResult = await resolveFirebaseUserFromToken("token-new");
    expect(reauthResult.openId).toBe("user-reauth");
  });
});
