import { describe, expect, it, vi, beforeEach } from "vitest";
import { FieldValue } from "firebase-admin/firestore";

const mockDocUpdate = vi.fn().mockResolvedValue(undefined);
const mockDocGet = vi.fn();
const mockAddSyncFailure = vi.fn().mockResolvedValue({ id: "sync-fail-1" });
const mockGet = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((name: string) => {
      if (name === "sync_failures") return { add: mockAddSyncFailure };
      return {
        doc: (id: string) => ({ update: mockDocUpdate, get: mockDocGet }),
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        get: mockGet,
      };
    }),
  },
}));

const rateLimitCalls = new Map<string, number>();
const mockAssertRateLimit = vi.fn(async (key: string, opts?: any) => {
  const current = (rateLimitCalls.get(key) || 0) + 1;
  rateLimitCalls.set(key, current);
  const max = opts?.maxRequests ?? 5;
  if (current > max) {
    throw new Error("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  }
});

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: (...args: any[]) => mockAssertRateLimit(args[0], args[1]),
}));

const mockCreateRequest = vi.fn();
const mockCreateActivity = vi.fn();

vi.mock("./db.js", () => ({
  createConsultationRequest: (...args: any[]) => mockCreateRequest(...args),
  createConsultationActivity: (...args: any[]) => mockCreateActivity(...args),
  getConsultationRequestById: vi.fn(),
  listUsers: vi.fn().mockResolvedValue([]),
  createOperatorNotification: vi.fn().mockResolvedValue(undefined),
  queueLeadAutomations: vi.fn().mockResolvedValue(undefined),
  recordReferralUsage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => ({}),
}));

import { consultationsRouter } from "./routers/consultations.js";

describe("HOTFIX17-A: Lead Integrity & Deduplication Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rateLimitCalls.clear();
  });

  it("1. 30일 이내 중복 인입 시 토큰 미반환 및 JSON 토큰/경로 0건 검증", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [{
        id: "consult-existing-001",
        ref: { update: mockDocUpdate },
        data: () => ({ reapplyCount: 1, portalToken: "portal-token-existing-123", portalExpiresAt: new Date(Date.now() + 86400000) }),
      }],
    });
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const result = await caller.create({
      idempotencyKey: crypto.randomUUID(), name: "재신청고객", phone: "010-1234-5678",
      preferredAt: tomorrow, timezone: "Asia/Seoul", planJson: { productIds: ["p1"], monthlyTotal: 30000 },
      preferredChannel: "phone", marketingConsent: true, consent: true,
    });
    expect(result.id).toBe("consult-existing-001");
    expect(result.isDuplicate).toBe(true);
    expect(result.portalToken).toBeUndefined();
    expect(result.confirmationToken).toBeUndefined();
    const json = JSON.stringify(result);
    console.log("=== RAW DUPLICATE LEAD RESPONSE JSON ===");
    console.log(json);
    console.log("=========================================");
    expect(json).not.toMatch(/portalToken|confirmationToken|\/my-consultation\//);
    expect(mockDocUpdate).toHaveBeenCalledWith(expect.objectContaining({ duplicateOf: "consult-existing-001", reopenedAt: expect.any(Date) }));
    expect(mockDocUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ leadStage: "new" }));
    expect(mockCreateRequest).not.toHaveBeenCalled();
  });

  it("2. 안내 문자 재발송: 3회 성공 후 4회째 429(TOO_MANY_REQUESTS) 반환 및 전화번호/토큰 미노출", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockDocGet.mockResolvedValue({
      exists: true,
      data: () => ({ phone: "010-1234-5678", name: "재신청고객", portalToken: "secret-token-123" }),
    });
    for (let i = 1; i <= 3; i++) {
      const res = await caller.create({ action: "resendSms", consultationId: "consult-existing-001", phone: "010-1234-5678" });
      expect(res.success).toBe(true);
      const json = JSON.stringify(res);
      expect(json).not.toMatch(/portalToken|confirmationToken|\/my-consultation\/|secret-token-123/);
    }
    try {
      await caller.create({ action: "resendSms", consultationId: "consult-existing-001", phone: "010-1234-5678" });
      expect.unreachable("4회째 호출은 429 에러로 거부되어야 합니다.");
    } catch (err: any) {
      console.log("=== RAW 429 ERROR OUTPUT ===");
      console.log(`code: ${err.code}`);
      console.log(`message: ${err.message}`);
      console.log("============================");
      expect(err.code).toBe("TOO_MANY_REQUESTS");
      expect(err.message).toMatch(/문자 재발송 한도|TOO_MANY_REQUESTS/);
    }
  });

  it("3. 종결군(installed) 리드 재신청 시 leadStage 유지", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [{
        id: "consult-installed-001",
        ref: { update: mockDocUpdate },
        data: () => ({ leadStage: "installed", reapplyCount: 2 }),
      }],
    });
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const result = await caller.create({
      idempotencyKey: crypto.randomUUID(), name: "설치완료고객", phone: "010-1111-2222",
      preferredAt: tomorrow, timezone: "Asia/Seoul", planJson: { productIds: ["p1"], monthlyTotal: 30000 },
      preferredChannel: "phone", marketingConsent: true, consent: true,
    });
    expect(result.id).toBe("consult-installed-001");
    expect(mockDocUpdate).toHaveBeenCalledWith(expect.objectContaining({ duplicateOf: "consult-installed-001", reopenedAt: expect.any(Date) }));
    expect(mockDocUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ leadStage: expect.anything() }));
  });

  it("4. 진행군(consulting) 리드 재신청 시 leadStage 유지 및 reopenedAt/reopenCount 기록", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [{
        id: "consult-ongoing-001",
        ref: { update: mockDocUpdate },
        data: () => ({ leadStage: "consulting", reopenCount: 1 }),
      }],
    });
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const result = await caller.create({
      idempotencyKey: crypto.randomUUID(), name: "진행중고객", phone: "010-3333-4444",
      preferredAt: tomorrow, timezone: "Asia/Seoul", planJson: { productIds: ["p1"], monthlyTotal: 30000 },
      preferredChannel: "phone", marketingConsent: true, consent: true,
    });
    expect(result.id).toBe("consult-ongoing-001");
    expect(mockDocUpdate).toHaveBeenCalledWith(expect.objectContaining({ duplicateOf: "consult-ongoing-001", reopenedAt: expect.any(Date), reopenCount: expect.anything() }));
    expect(mockDocUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ leadStage: expect.anything() }));
  });

  it("5. 신규 리드 접수 후 후속 활동 실패 시에도 상담 접수는 성공(200) 응답 반환", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    mockGet.mockResolvedValueOnce({ empty: true, docs: [] });
    mockCreateRequest.mockResolvedValueOnce("consult-new-999");
    mockCreateActivity.mockRejectedValueOnce(new Error("Activity service network fail"));
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const result = await caller.create({
      idempotencyKey: crypto.randomUUID(), name: "신규고객", phone: "010-9876-5432",
      preferredAt: tomorrow, timezone: "Asia/Seoul", planJson: { productIds: ["p2"], monthlyTotal: 45000 },
      preferredChannel: "phone", marketingConsent: true, consent: true,
    });
    expect(result.id).toBe("consult-new-999");
    expect(result.portalToken).toBeDefined();
  });
});
