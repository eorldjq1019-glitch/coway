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
import { reserveAttempt, resetAuthLocksForTests, pwSubject } from "./authLock.js";
import { TRPCError } from "@trpc/server";

describe("server/auth.pwLockToken.test.ts (잠긴 동안 발급된 토큰 거절)", () => {
  beforeEach(() => {
    userStore.clear();
    updateSpy.mockClear();
    mockClaims = null;
    resetAuthLocksForTests();
  });

  it("1. 사용자 { openId: 'u1', email: 'lock@x.com', role: 'agent' } 넣고 5회 잠금 → auth_time이 지금인 토큰은 UNAUTHORIZED 거절", async () => {
    userStore.set("u1", { id: "u1", openId: "u1", email: "lock@x.com", role: "agent" });
    const nowSec = Math.floor(Date.now() / 1000);
    const lockNow = nowSec * 1000;
    for (let i = 0; i < 5; i++) {
      await reserveAttempt("pw", pwSubject("lock@x.com"), { openId: "u1", email: "lock@x.com" }, lockNow);
    }
    mockClaims = {
      user_id: "u1",
      email: "lock@x.com",
      auth_time: nowSec,
    };
    await expect(resolveFirebaseUserFromToken("token-now")).rejects.toThrow(TRPCError);
    try {
      await resolveFirebaseUserFromToken("token-now");
      expect.fail("should have thrown UNAUTHORIZED");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("UNAUTHORIZED");
    }
  });

  it("2. 같은 상황에서 auth_time이 잠금 시작보다 60초 전인 토큰은 통과", async () => {
    userStore.set("u1", { id: "u1", openId: "u1", email: "lock@x.com", role: "agent" });
    const nowSec = Math.floor(Date.now() / 1000);
    const lockNow = nowSec * 1000;
    for (let i = 0; i < 5; i++) {
      await reserveAttempt("pw", pwSubject("lock@x.com"), { openId: "u1", email: "lock@x.com" }, lockNow);
    }
    mockClaims = {
      user_id: "u1",
      email: "lock@x.com",
      auth_time: nowSec - 60,
    };
    const user = await resolveFirebaseUserFromToken("token-before");
    expect(user).toBeDefined();
    expect(user.openId).toBe("u1");
  });

  it("3. 잠금이 없으면 통과", async () => {
    userStore.set("u1", { id: "u1", openId: "u1", email: "lock@x.com", role: "agent" });
    mockClaims = {
      user_id: "u1",
      email: "lock@x.com",
      auth_time: 1000,
    };
    const user = await resolveFirebaseUserFromToken("token-unlocked");
    expect(user).toBeDefined();
    expect(user.openId).toBe("u1");
  });
});
