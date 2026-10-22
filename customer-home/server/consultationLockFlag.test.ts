import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({ flags: vi.fn(), runTransaction: vi.fn() }));

vi.mock("./db/featureFlags.js", () => ({
  listFeatureFlags: h.flags,
  listFeatureFlagsWithState: vi.fn(async () => ({ flags: await h.flags(), state: "fresh" })),
}));
vi.mock("./_core/firestore.js", () => ({ firestore: { runTransaction: h.runTransaction } }));
vi.mock("firebase-admin/firestore", () => ({
  Timestamp: { fromMillis: (ms: number) => ({ toMillis: () => ms }) },
  FieldValue: { delete: () => ({}) },
}));
vi.mock("./db/collections.js", () => ({ consultationDoc: (id: string) => ({ id }) }));
vi.mock("./db.js", () => ({ createAuditLog: vi.fn(async () => {}) }));
vi.mock("./leadAccessHelpers.js", () => ({ assertLeadAccessById: vi.fn(async () => ({})) }));
vi.mock("./db/leadCrypto.js", () => ({ decryptLeadField: (v: string) => v, maskDisplayName: (v: string) => v }));
vi.mock("./_core/trpc.js", async () => {
  const { initTRPC } = await import("@trpc/server");
  const t = initTRPC.context<any>().create();
  return { router: t.router, firebaseAgentProcedure: t.procedure, firebaseAdminProcedure: t.procedure };
});

import { consultationLocksRouter } from "./routers/consultationLocks.js";
import { isConsultationLockEnabled, __resetLockFlagCache } from "./db/consultationLockFlag.js";

const flag = (isEnabled: boolean) => [{ key: "consultation_lock", isEnabled }];
const caller = () => consultationLocksRouter.createCaller({ user: { openId: "me", name: "나" } } as any);
const otherLock = { lockedBy: { openId: "other", name: "남", lockedAt: { toMillis: () => Date.now() } } };

describe("consultation_lock 스위치", () => {
  beforeEach(() => {
    __resetLockFlagCache();
    vi.clearAllMocks();
    h.runTransaction.mockImplementation(async (fn: any) =>
      fn({ get: async () => ({ exists: true, data: () => otherLock }), update: vi.fn() }));
  });

  it("(a) 꺼짐: CONFLICT 없이 isLocked false, 트랜잭션 0회", async () => {
    h.flags.mockResolvedValue(flag(false));
    expect(await isConsultationLockEnabled()).toBe(false);
    const res = await caller().lockConsultation({ consultationId: "c1" });
    expect(res.isLocked).toBe(false);
    expect(h.runTransaction).not.toHaveBeenCalled();
  });

  it("(b) 켜짐: 기존처럼 CONFLICT", async () => {
    h.flags.mockResolvedValue(flag(true));
    await expect(caller().lockConsultation({ consultationId: "c1" })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("(c) 조회 throw → true", async () => {
    h.flags.mockRejectedValue(new Error("boom"));
    expect(await isConsultationLockEnabled()).toBe(true);
  });

  it("(d) 항목 없음 → true", async () => {
    h.flags.mockResolvedValue([]);
    expect(await isConsultationLockEnabled()).toBe(true);
  });

  it("(e) 30초 캐시: 두 번 호출해도 조회 1회", async () => {
    h.flags.mockResolvedValue(flag(false));
    await isConsultationLockEnabled();
    await isConsultationLockEnabled();
    expect(h.flags).toHaveBeenCalledTimes(1);
  });
});
