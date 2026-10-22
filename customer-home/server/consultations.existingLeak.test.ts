import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const mockDocUpdate = vi.fn().mockResolvedValue(undefined);
const mockDocGet = vi.fn();
const mockGet = vi.fn();
const mockColGet = vi.fn().mockResolvedValue({ empty: true, docs: [] });
const rateLimitCalls = new Map<string, number>();
const mockCreateRequest = vi.fn();
const mockCreateActivity = vi.fn();
const mockQueueLeadAutomations = vi.fn().mockResolvedValue(undefined);
const txDocStore = new Map<string, any>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((name: string) => {
      if (name === "sync_failures") return { add: vi.fn().mockResolvedValue({ id: "sync-fail-1" }) };
      return {
        _isCol: true,
        name,
        doc: (id: string) => {
          if (id.includes("/")) {
            throw new Error(`Invalid Firestore doc path: ${id}`);
          }
          return {
            _isDoc: true,
            id,
            colName: name,
            update: mockDocUpdate,
            set: vi.fn().mockResolvedValue(undefined),
            get: vi.fn(async () => {
              if (name === "legal_docs") return { exists: true, data: () => ({ version: "1.0", contentHash: "h" }) };
              return await mockDocGet(id);
            }),
          };
        },
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        get: mockColGet,
      };
    }),
    runTransaction: vi.fn(async (fn: any) => {
      const tx = {
        get: vi.fn(async (refOrQuery: any) => {
          if (refOrQuery?._isDoc) {
            if (txDocStore.has(refOrQuery.id)) return { exists: true, id: refOrQuery.id, data: () => txDocStore.get(refOrQuery.id) };
            if (refOrQuery.colName === "leadGuards") return { exists: false };
            return await mockDocGet(refOrQuery.id);
          }
          return await mockGet();
        }),
        set: vi.fn((ref: any, data: any) => { if (ref?.id) txDocStore.set(ref.id, data); }),
        update: vi.fn((ref: any, data: any) => {
          if (ref?.id && txDocStore.has(ref.id)) txDocStore.set(ref.id, { ...txDocStore.get(ref.id), ...data });
          mockDocUpdate(data);
        }),
        create: vi.fn((ref: any, data: any) => { if (ref?.id) txDocStore.set(ref.id, data); }),
      };
      return await fn(tx);
    }),
  },
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: (key: string, opts?: any) => {
    const cur = (rateLimitCalls.get(key) || 0) + 1;
    rateLimitCalls.set(key, cur);
    if (cur > (opts?.maxRequests ?? 5)) throw Object.assign(new Error("Rate limit exceeded"), { code: "TOO_MANY_REQUESTS" });
  },
}));

vi.mock("./db.js", () => ({
  createConsultationRequest: (...args: any[]) => mockCreateRequest(...args),
  createConsultationActivity: (...args: any[]) => mockCreateActivity(...args),
  getConsultationRequestById: vi.fn(),
  listUsers: vi.fn().mockResolvedValue([]),
  createOperatorNotification: vi.fn().mockResolvedValue(undefined),
  queueLeadAutomations: (...args: any[]) => mockQueueLeadAutomations(...args),
  recordReferralUsage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/slaConfig.js", () => ({ getSlaMinutes: async () => 240, slaMinutesFrom: () => 240 }));
vi.mock("./_core/supabase.js", () => ({ isSupabaseConfigured: () => false, getSupabaseClient: () => ({}) }));

import { consultationsRouter, createConsultationCore } from "./routers/consultations.js";
import { encryptLeadField } from "./db/leadCrypto.js";

const basePayload = (overrides: Record<string, any> = {}) => ({
  idempotencyKey: crypto.randomUUID(),
  name: "중복테스트고객",
  phone: "010-1234-5678",
  preferredAt: new Date(Date.now() + 86400000).toISOString(),
  timezone: "Asia/Seoul",
  planJson: { productIds: ["p1"], monthlyTotal: 30000 },
  preferredChannel: "phone",
  marketingConsent: true,
  consent: true,
  ...overrides,
});

describe("PL-W1A-3: consultations existingLeak & resendSms hardening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    txDocStore.clear();
    rateLimitCalls.clear();
    mockColGet.mockResolvedValue({ empty: true, docs: [] });
  });

  it("1. 같은 번호 재신청 시 라우터 응답 id는 빈 문자열('')이며 isDuplicate: true", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [{
        id: "consult-existing-secret-999",
        ref: { update: mockDocUpdate },
        data: () => ({ reapplyCount: 1, portalToken: "secret-portal-tok", portalExpiresAt: new Date(Date.now() + 86400000) }),
      }],
    });
    const result = await caller.create(basePayload());
    expect(result.isDuplicate).toBe(true);
    expect(result.id).toBe("");
  });

  it("2. failoverReplay가 사용하는 createConsultationCore 반환 id는 기존 ID를 유지", async () => {
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [{
        id: "consult-existing-secret-999",
        ref: { update: mockDocUpdate },
        data: () => ({ reapplyCount: 1, portalToken: "secret-portal-tok", portalExpiresAt: new Date(Date.now() + 86400000) }),
      }],
    });
    const coreResult = await createConsultationCore(basePayload());
    expect(coreResult.isDuplicate).toBe(true);
    expect(coreResult.id).toBe("consult-existing-secret-999");
  });

  it("3. resendSms: 없는 id, 빈 문자열, a/b, 다른 번호, 4회째 모두 동일한 { id: '', isDuplicate: true, success: true } 응답", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });

    // A. 없는 id
    mockDocGet.mockResolvedValueOnce({ exists: false });
    const resNotFound = await caller.create({ action: "resendSms", consultationId: "non-existent-id" });
    expect(resNotFound).toEqual({ id: "", isDuplicate: true, success: true });

    // B. 빈 문자열
    mockDocGet.mockResolvedValueOnce({ exists: false });
    const resEmpty = await caller.create({ action: "resendSms", consultationId: "" });
    expect(resEmpty).toEqual({ id: "", isDuplicate: true, success: true });

    // C. 경로 예외를 일으키는 'a/b'
    const resSlash = await caller.create({ action: "resendSms", consultationId: "a/b" });
    expect(resSlash).toEqual({ id: "", isDuplicate: true, success: true });

    // D. 유효한 문서지만 전화번호 없음/불일치
    mockDocGet.mockResolvedValueOnce({ exists: true, data: () => ({ phone: "invalid-phone" }) });
    const resBadPhone = await caller.create({ action: "resendSms", consultationId: "bad-phone-doc" });
    expect(resBadPhone).toEqual({ id: "", isDuplicate: true, success: true });

    // E. 4회째 호출 (전화번호 기준 일 3회 초과 시에도 동일 응답)
    mockDocGet.mockResolvedValue({ exists: true, data: () => ({ phone: encryptLeadField("010-9999-8888") }) });
    for (let i = 1; i <= 3; i++) {
      const res = await caller.create({ action: "resendSms", consultationId: "valid-doc-4th" });
      expect(res).toEqual({ id: "", isDuplicate: true, success: true });
    }
    const res4th = await caller.create({ action: "resendSms", consultationId: "valid-doc-4th" });
    expect(res4th).toEqual({ id: "", isDuplicate: true, success: true });
  });

  it("4. resendSms: 129자 consultationId는 zod validation BAD_REQUEST 에러", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    const longId = "x".repeat(129);
    await expect(caller.create({ action: "resendSms", consultationId: longId })).rejects.toThrow();
  });

  it("5. resendSms: IP 11회째 호출 시 429 TOO_MANY_REQUESTS 거부", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "10.0.0.1" } as any, user: null });
    mockDocGet.mockResolvedValue({ exists: true, data: () => ({ phone: encryptLeadField("010-1111-2222") }) });

    for (let i = 1; i <= 10; i++) {
      const res = await caller.create({ action: "resendSms", consultationId: "ip-limit-doc" });
      expect(res).toEqual({ id: "", isDuplicate: true, success: true });
    }

    await expect(caller.create({ action: "resendSms", consultationId: "ip-limit-doc" }))
      .rejects.toThrow("Rate limit exceeded");
  });

  it("6. resendSms: 병렬 2회 호출 시 예외 없이 성공", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockDocGet.mockResolvedValue({ exists: true, data: () => ({ phone: encryptLeadField("010-3333-4444") }) });

    const [res1, res2] = await Promise.all([
      caller.create({ action: "resendSms", consultationId: "parallel-doc-1" }),
      caller.create({ action: "resendSms", consultationId: "parallel-doc-2" }),
    ]);

    expect(res1).toEqual({ id: "", isDuplicate: true, success: true });
    expect(res2).toEqual({ id: "", isDuplicate: true, success: true });
  });
});
