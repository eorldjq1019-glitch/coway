import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { generateSync } from "otplib";
import { TRPCError } from "@trpc/server";
import { appRouter } from "./routers.js";
import { clearMemoryMfaStore, updateUserMfaTotpCounter } from "./db/userMfa.js";
import { resetRateLimitForTests } from "./rateLimit.js";
import { resetUserLookupForTests } from "./routers/securityMfa.js";
import { bumpSessionVersion } from "./db/admin.users.js";
import { resetAuthLocksForTests } from "./authLock.js";

const mockStore = new Map<string, any>();
vi.mock("./_core/firestore.js", () => {
  const getDoc = (p: string) => ({
    exists: mockStore.has(p),
    data: () => mockStore.get(p) || null,
    id: p.split("/")[1] || p,
    ref: { path: p, id: p.split("/")[1] || p },
  });
  const tx = {
    get: vi.fn(async (r: any) =>
      r?._query
        ? mockStore.has(`users/${r._id}`)
          ? { empty: false, docs: [getDoc(`users/${r._id}`)] }
          : { empty: true, docs: [] }
        : getDoc(r?.path || `users/${r}`)
    ),
    set: vi.fn((r: any, d: any, o?: any) => {
      const p = r?.path || r;
      mockStore.set(p, o?.merge ? { ...(mockStore.get(p) || {}), ...d } : { ...d });
    }),
    update: vi.fn((r: any, pth: any) => {
      const p = r?.path || r;
      const cur = { ...(mockStore.get(p) || {}) };
      for (const [k, v] of Object.entries(pth)) {
        if (v && typeof v === "object" && (v as any).constructor?.name?.includes("Delete")) {
          delete cur[k];
        } else {
          cur[k] = v;
        }
      }
      mockStore.set(p, cur);
    }),
    delete: vi.fn((r: any) => {
      mockStore.delete(r?.path || r);
    }),
  };
  return {
    firestore: {
      collection: vi.fn((col: string) => ({
        doc: vi.fn((id: string) => {
          const path = `${col}/${id}`;
          return {
            id,
            path,
            get: async () => getDoc(path),
            set: async (d: any, o?: any) => tx.set({ path }, d, o),
            update: async (p: any) => tx.update({ path }, p),
            delete: async () => tx.delete({ path }),
          };
        }),
        where: vi.fn((_f: string, _op: string, val: string) => ({
          limit: vi.fn(() => ({
            _query: true,
            _id: val,
            path: `${col}/${val}`,
            get: async () => tx.get({ _query: true, _id: val }),
          })),
        })),
      })),
      runTransaction: vi.fn(async (cb: any) => cb(tx)),
    },
  };
});

vi.mock("./db/admin.users.js", async (orig) => ({
  ...(await orig<any>()),
  bumpSessionVersion: vi.fn(async () => {}),
}));

describe("OTP Lock Integration (authLock.otp.test.ts)", () => {
  beforeEach(() => {
    mockStore.clear();
    clearMemoryMfaStore();
    resetRateLimitForTests();
    resetUserLookupForTests();
    resetAuthLocksForTests();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function makeManager(suffix: string) {
    return {
      id: `u_mgr_${suffix}`,
      openId: `mgr_${suffix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      email: `mgr_${suffix}@coway.test`,
      role: "manager" as const,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    };
  }

  function createCaller(user: any, headers: Record<string, string> = {}) {
    const defaultIp = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}`;
    return appRouter.createCaller({
      user,
      req: {
        headers: { "x-test-enforce-mfa": "true", "x-forwarded-for": defaultIp, ...headers },
        cookies: {},
      },
      res: { cookie: () => {}, clearCookie: () => {} },
    } as any);
  }

  async function enrollUser(manager: any) {
    const caller = createCaller(manager);
    const startRes = await caller.securityMfa.enroll.start();
    const validToken = generateSync({ secret: startRes.secret });
    await caller.securityMfa.enroll.confirm({ token: validToken });
    return { secret: startRes.secret, backupCodes: startRes.backupCodes, caller };
  }

  it("challenge.verify: 틀린 코드 5회 뒤에는 맞는 코드도 TOO_MANY_REQUESTS", async () => {
    const manager = makeManager("verify_lock");
    const { secret, caller } = await enrollUser(manager);

    for (let i = 0; i < 5; i++) {
      resetRateLimitForTests();
      await expect(
        caller.securityMfa.challenge.verify({ token: "000000" })
      ).rejects.toThrow(TRPCError);
    }

    resetRateLimitForTests();
    await updateUserMfaTotpCounter(manager.openId, 0);
    const validToken = generateSync({ secret });

    try {
      await caller.securityMfa.challenge.verify({ token: validToken });
      expect.fail("should have thrown TOO_MANY_REQUESTS");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("TOO_MANY_REQUESTS");
      expect(err.message).toContain("5분");
    }
  });

  it("regenerateBackupCodes: 틀린 코드 5회 뒤에는 맞는 코드도 TOO_MANY_REQUESTS", async () => {
    const manager = makeManager("regen_lock");
    const { secret, caller } = await enrollUser(manager);

    for (let i = 0; i < 5; i++) {
      resetRateLimitForTests();
      await expect(
        caller.securityMfa.regenerateBackupCodes({ token: "000000" })
      ).rejects.toThrow(TRPCError);
    }

    resetRateLimitForTests();
    await updateUserMfaTotpCounter(manager.openId, 0);
    const validToken = generateSync({ secret });

    try {
      await caller.securityMfa.regenerateBackupCodes({ token: validToken });
      expect.fail("should have thrown TOO_MANY_REQUESTS");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("TOO_MANY_REQUESTS");
      expect(err.message).toContain("5분");
    }
  });

  it("enroll.start(currentToken): 틀린 코드 5회 뒤에는 맞는 코드도 TOO_MANY_REQUESTS", async () => {
    const manager = makeManager("reenroll_lock");
    const { secret, caller } = await enrollUser(manager);

    for (let i = 0; i < 5; i++) {
      resetRateLimitForTests();
      await expect(
        caller.securityMfa.enroll.start({ currentToken: "000000" })
      ).rejects.toThrow(TRPCError);
    }

    resetRateLimitForTests();
    await updateUserMfaTotpCounter(manager.openId, 0);
    const validToken = generateSync({ secret });

    try {
      await caller.securityMfa.enroll.start({ currentToken: validToken });
      expect.fail("should have thrown TOO_MANY_REQUESTS");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("TOO_MANY_REQUESTS");
      expect(err.message).toContain("5분");
    }
  });

  it("MFA 미활성 오류는 횟수에 안 들어감", async () => {
    const manager = makeManager("unactivated");
    const caller = createCaller(manager);

    for (let i = 0; i < 6; i++) {
      resetRateLimitForTests();
      try {
        await caller.securityMfa.challenge.verify({ token: "123456" });
        expect.fail("should throw");
      } catch (err: any) {
        expect(err).toBeInstanceOf(TRPCError);
        expect(err.code).toBe("BAD_REQUEST");
        expect(err.message).toBe("MFA가 활성화되어 있지 않습니다.");
      }
    }
  });

  it("성공하면 초기화", async () => {
    const manager = makeManager("reset_on_success");
    const { backupCodes, caller } = await enrollUser(manager);

    for (let i = 0; i < 4; i++) {
      resetRateLimitForTests();
      await expect(
        caller.securityMfa.challenge.verify({ token: "000000" })
      ).rejects.toThrow();
    }

    resetRateLimitForTests();
    const res1 = await caller.securityMfa.challenge.verify({ token: backupCodes[0]! });
    expect(res1.success).toBe(true);

    for (let i = 0; i < 4; i++) {
      resetRateLimitForTests();
      await expect(
        caller.securityMfa.challenge.verify({ token: "000000" })
      ).rejects.toThrow();
    }

    resetRateLimitForTests();
    const res2 = await caller.securityMfa.challenge.verify({ token: backupCodes[1]! });
    expect(res2.success).toBe(true);
  });

  it("4단계에서 bumpSessionVersion 호출", async () => {
    vi.useFakeTimers();
    let fakeNow = new Date("2026-11-17T12:00:00.000Z").getTime();
    vi.setSystemTime(fakeNow);

    const manager = makeManager("bump_stage4");
    const { caller } = await enrollUser(manager);

    const durationsMs = [5 * 60_000, 10 * 60_000, 30 * 60_000];

    // Stage 1 to 4: 4 stages * 5 fails = 20 fails
    for (let stage = 1; stage <= 4; stage++) {
      for (let i = 0; i < 5; i++) {
        resetRateLimitForTests();
        await expect(
          caller.securityMfa.challenge.verify({ token: "000000" })
        ).rejects.toThrow();
      }
      if (stage <= 3) {
        fakeNow += durationsMs[stage - 1] + 1000;
        vi.setSystemTime(fakeNow);
      }
    }

    expect(bumpSessionVersion).toHaveBeenCalledWith(manager.openId);
  });
});
