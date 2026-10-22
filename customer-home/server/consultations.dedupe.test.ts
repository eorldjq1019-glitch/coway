import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const mockDocUpdate = vi.fn().mockResolvedValue(undefined), mockDocGet = vi.fn(), mockGet = vi.fn(), mockColGet = vi.fn().mockResolvedValue({ empty: true, docs: [] });
const rateLimitCalls = new Map<string, number>(), mockCreateRequest = vi.fn(), mockCreateActivity = vi.fn(), mockQueueLeadAutomations = vi.fn().mockResolvedValue(undefined);
const txDocStore = new Map<string, any>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((name: string) => {
      if (name === "sync_failures") return { add: vi.fn().mockResolvedValue({ id: "sync-fail-1" }) };
      return {
        _isCol: true, name,
        doc: (id: string) => ({
          _isDoc: true, id, colName: name, update: mockDocUpdate, set: vi.fn().mockResolvedValue(undefined),
          get: vi.fn(async () => {
            if (name === "legal_docs") return { exists: true, data: () => ({ version: "1.0", contentHash: "h" }) };
            return await mockDocGet(id);
          }),
        }),
        where: vi.fn().mockReturnThis(), orderBy: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(),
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

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => ({}),
}));

import { consultationsRouter } from "./routers/consultations.js";

const basePayload = (overrides: Record<string, any> = {}) => ({
  idempotencyKey: crypto.randomUUID(), name: "테스트고객", phone: "010-1234-5678",
  preferredAt: new Date(Date.now() + 86400000).toISOString(), timezone: "Asia/Seoul",
  planJson: { productIds: ["p1"], monthlyTotal: 30000 }, preferredChannel: "phone",
  marketingConsent: true, consent: true, ...overrides,
});

describe("HOTFIX17-A & PL-W1A: Lead Integrity & Deduplication Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    txDocStore.clear();
    rateLimitCalls.clear();
    mockColGet.mockResolvedValue({ empty: true, docs: [] });
  });

  it("1. 30일 이내 중복 인입 시 토큰 미반환 및 ID 은닉 (id='')", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [{
        id: "consult-existing-001",
        ref: { update: mockDocUpdate },
        data: () => ({ reapplyCount: 1, portalToken: "portal-token-existing-123", portalExpiresAt: new Date(Date.now() + 86400000) }),
      }],
    });
    const result = await caller.create(basePayload({ name: "재신청고객" }));
    expect(result.id).toBe("");
    expect(result.isDuplicate).toBe(true);
    expect(result.portalToken).toBeUndefined();
    expect(result.confirmationToken).toBeUndefined();
    const json = JSON.stringify(result);
    expect(json).not.toMatch(/portalToken|confirmationToken|\/my-consultation\//);
    expect(mockDocUpdate).toHaveBeenCalledWith(expect.objectContaining({ duplicateOf: "consult-existing-001", reopenedAt: expect.any(Date) }));
    expect(mockDocUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ leadStage: "new" }));
    expect(mockCreateRequest).not.toHaveBeenCalled();
  });

  it("2. 안내 문자 재발송: 3회 성공 후 4회째에도 { id: '', isDuplicate: true, success: true } 일관 반환", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockDocGet.mockResolvedValue({ exists: true, data: () => ({ phone: "010-1234-5678", name: "재신청고객", portalToken: "secret-token-123" }) });
    for (let i = 1; i <= 3; i++) {
      const res = await caller.create({ action: "resendSms", consultationId: "consult-existing-001", phone: "010-1234-5678" });
      expect(res.success).toBe(true);
      expect(res.id).toBe("");
      expect(JSON.stringify(res)).not.toMatch(/portalToken|confirmationToken|\/my-consultation\/|secret-token-123/);
    }
    const res4 = await caller.create({ action: "resendSms", consultationId: "consult-existing-001", phone: "010-1234-5678" });
    expect(res4).toEqual({ id: "", isDuplicate: true, success: true });
  });

  it("2-b. 안내 문자 재발송 시 모든 템플릿 예약된 경우에도 일관된 성공 응답 반환", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockDocGet.mockResolvedValueOnce({ exists: true, data: () => ({ phone: "010-1234-5678", name: "재발송고객" }) });
    mockQueueLeadAutomations.mockResolvedValueOnce({ createdCount: 0, skippedCount: 3 });
    const res = await caller.create({ action: "resendSms", consultationId: "consult-conflict-001", phone: "010-1234-5678" });
    expect(res).toEqual({ id: "", isDuplicate: true, success: true });
  });

  it("2-c. 안내 문자 재발송 시 일부 템플릿 성공적 예약 시 정상 반환 (id='')", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockDocGet.mockResolvedValueOnce({ exists: true, data: () => ({ phone: "010-1234-5678", name: "재발송고객" }) });
    mockQueueLeadAutomations.mockResolvedValueOnce({ createdCount: 1, skippedCount: 2 });
    const res = await caller.create({ action: "resendSms", consultationId: "consult-partial-001", phone: "010-1234-5678" });
    expect(res.success).toBe(true);
    expect(res.id).toBe("");
  });

  it("3. 종결군(installed) 리드 재신청 시 leadStage 유지 및 id=''", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockGet.mockResolvedValueOnce({ empty: false, docs: [{ id: "consult-installed-001", ref: { update: mockDocUpdate }, data: () => ({ leadStage: "installed", reapplyCount: 2 }) }] });
    const result = await caller.create(basePayload({ name: "설치완료고객", phone: "010-1111-2222" }));
    expect(result.id).toBe("");
    expect(result.isDuplicate).toBe(true);
    expect(mockDocUpdate).toHaveBeenCalledWith(expect.objectContaining({ duplicateOf: "consult-installed-001", reopenedAt: expect.any(Date) }));
    expect(mockDocUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ leadStage: expect.anything() }));
  });

  it("4. 진행군(consulting) 리드 재신청 시 leadStage 유지 및 reopenedAt/reopenCount 기록, id=''", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockGet.mockResolvedValueOnce({ empty: false, docs: [{ id: "consult-ongoing-001", ref: { update: mockDocUpdate }, data: () => ({ leadStage: "consulting", reopenCount: 1 }) }] });
    const result = await caller.create(basePayload({ name: "진행중고객", phone: "010-3333-4444" }));
    expect(result.id).toBe("");
    expect(result.isDuplicate).toBe(true);
    expect(mockDocUpdate).toHaveBeenCalledWith(expect.objectContaining({ duplicateOf: "consult-ongoing-001", reopenedAt: expect.any(Date), reopenCount: expect.anything() }));
    expect(mockDocUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ leadStage: expect.anything() }));
  });

  it("5. 신규 리드 접수 후 후속 활동 실패 시에도 상담 접수는 성공(200) 응답 반환", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockGet.mockResolvedValueOnce({ empty: true, docs: [] });
    mockCreateActivity.mockRejectedValueOnce(new Error("Activity service network fail"));
    const idemKey = crypto.randomUUID();
    const result = await caller.create(basePayload({ idempotencyKey: idemKey, name: "신규고객", phone: "010-9876-5432" }));
    expect(result.id).toBe(idemKey);
    expect(result.portalToken).toBeDefined();
  });

  it("6. 레거시 30일 조회: 숫자형 재접수 시 isDuplicate: true 및 id=''", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    for (const legacyPhone of ["+821012345678", "00821012345678", "010-1234-5678"]) {
      txDocStore.clear(); mockGet.mockReset(); mockDocUpdate.mockReset();
      mockColGet.mockResolvedValueOnce({ empty: false, docs: [{ id: `legacy-${legacyPhone}`, ref: { update: mockDocUpdate }, data: () => ({ phone: legacyPhone, leadStage: "consulting", reopenCount: 0 }) }] });
      mockGet.mockResolvedValueOnce({ empty: true, docs: [] });
      mockDocGet.mockResolvedValueOnce({ exists: true, id: `legacy-${legacyPhone}`, ref: { update: mockDocUpdate }, data: () => ({ phone: legacyPhone, leadStage: "consulting", reopenCount: 0 }) });
      const result = await caller.create(basePayload({ name: "레거시고객", phone: "01012345678" }));
      expect(result.id).toBe("");
      expect(result.isDuplicate).toBe(true);
    }
  });

  it("7. 안내 문자 재발송: 기존 작업 존재 시에도 내부 로그 후 동일 응답 반환", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockDocGet.mockResolvedValue({ exists: true, data: () => ({ phone: "010-9999-8888", name: "재발송고객" }) });
    mockQueueLeadAutomations.mockRejectedValueOnce(new TRPCError({ code: "CONFLICT", message: "메시지 작업이 이미 존재합니다" }));
    const res = await caller.create({ action: "resendSms", consultationId: "consult-conflict-001" });
    expect(res).toEqual({ id: "", isDuplicate: true, success: true });
  });

  it("8. 같은 전화번호로 연속 신청 시 두 번째는 leadGuards 감지로 isDuplicate:true 및 id=''", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    const res1 = await caller.create(basePayload({ phone: "010-7777-8888", name: "중복고객" }));
    expect(res1.id).toBeDefined();
    expect(res1.portalToken).toBeDefined();

    const res2 = await caller.create(basePayload({ phone: "010-7777-8888", name: "중복고객재신청" }));
    expect(res2.isDuplicate).toBe(true);
    expect(res2.id).toBe("");
  });
});
