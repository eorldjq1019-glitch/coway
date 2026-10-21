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

const mockStore = new Map<string, any>();
vi.mock("./_core/firestore.js", () => {
  const getDoc = (p: string) => ({ exists: mockStore.has(p), data: () => mockStore.get(p) || null, id: p.split("/")[1] || p, ref: { path: p, id: p.split("/")[1] || p } });
  const tx = {
    get: vi.fn(async (r: any) => r?._query ? (mockStore.has(`users/${r._id}`) ? { empty: false, docs: [getDoc(`users/${r._id}`)] } : { empty: true, docs: [] }) : getDoc(r?.path || `users/${r}`)),
    set: vi.fn((r: any, d: any, o?: any) => { const p = r?.path || r; mockStore.set(p, o?.merge ? { ...(mockStore.get(p) || {}), ...d } : { ...d }); }),
    update: vi.fn((r: any, pth: any) => {
      const p = r?.path || r, cur = { ...(mockStore.get(p) || {}) };
      for (const [k, v] of Object.entries(pth)) { if (v && typeof v === "object" && (v as any).constructor?.name?.includes("Delete")) delete cur[k]; else cur[k] = v; }
      mockStore.set(p, cur);
    }),
    delete: vi.fn((r: any) => { mockStore.delete(r?.path || r); }),
  };
  return {
    firestore: {
      collection: vi.fn((col: string) => ({
        doc: vi.fn((id: string) => { const path = `${col}/${id}`; return { id, path, get: async () => getDoc(path), set: async (d: any, o?: any) => tx.set({ path }, d, o), update: async (p: any) => tx.update({ path }, p), delete: async () => tx.delete({ path }) }; }),
        where: vi.fn((_f: string, _op: string, val: string) => ({ limit: vi.fn(() => ({ _query: true, _id: val, path: `${col}/${val}`, get: async () => tx.get({ _query: true, _id: val }) })) })),
      })),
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
    mockStore.clear();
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
