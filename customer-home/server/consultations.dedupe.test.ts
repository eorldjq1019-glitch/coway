import { describe, expect, it, vi, beforeEach } from "vitest";
import { FieldValue } from "firebase-admin/firestore";

// Mock firestore
const mockDocUpdate = vi.fn().mockResolvedValue(undefined);
const mockAddSyncFailure = vi.fn().mockResolvedValue({ id: "sync-fail-1" });
const mockGet = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((name: string) => {
      if (name === "sync_failures") {
        return { add: mockAddSyncFailure };
      }
      return {
        doc: (id: string) => ({
          update: mockDocUpdate,
          get: mockGet,
        }),
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        get: mockGet,
      };
    }),
  },
}));

// Mock rate limit
vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

// Mock db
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

describe("M4: Consultations Deduplication & Resilience Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. 30일 이내 동일 정규화 전화번호 인입 시 기존 리드 재신청(reapplyCount 증가) 병합 처리", async () => {
    const caller = consultationsRouter.createCaller({
      req: { ip: "127.0.0.1" } as any,
      user: null,
    });

    // Simulate 30-day existing lead
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [
        {
          id: "consult-existing-001",
          ref: { update: mockDocUpdate },
          data: () => ({
            reapplyCount: 1,
            portalToken: "portal-token-existing-123",
            portalExpiresAt: new Date(Date.now() + 86400000),
          }),
        },
      ],
    });

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const result = await caller.create({
      idempotencyKey: crypto.randomUUID(),
      name: "재신청고객",
      phone: "010-1234-5678",
      preferredAt: tomorrow,
      timezone: "Asia/Seoul",
      planJson: { productIds: ["p1"], monthlyTotal: 30000 },
      preferredChannel: "phone",
      marketingConsent: true,
      consent: true,
    });

    // Assert existing lead was reopened and returned
    expect(result.id).toBe("consult-existing-001");
    expect(result.portalToken).toBe("portal-token-existing-123");
    expect(mockDocUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        reapplyCount: FieldValue.increment(1),
        duplicateOf: "consult-existing-001",
        leadStage: "new",
      })
    );
    // New consultation request should not have been created
    expect(mockCreateRequest).not.toHaveBeenCalled();
  });

  it("2. 신규 리드 접수 후 후속 활동(Activity/알림) 실패 시에도 상담 접수는 성공(200) 응답 반환", async () => {
    const caller = consultationsRouter.createCaller({
      req: { ip: "127.0.0.1" } as any,
      user: null,
    });

    // 1. Dedupe check: empty (신규 리드)
    mockGet.mockResolvedValueOnce({ empty: true, docs: [] });

    // 2. Create consultation success
    mockCreateRequest.mockResolvedValueOnce("consult-new-999");

    // 3. Activity throws error
    mockCreateActivity.mockRejectedValueOnce(new Error("Activity service network fail"));

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const result = await caller.create({
      idempotencyKey: crypto.randomUUID(),
      name: "신규고객",
      phone: "010-9876-5432",
      preferredAt: tomorrow,
      timezone: "Asia/Seoul",
      planJson: { productIds: ["p2"], monthlyTotal: 45000 },
      preferredChannel: "phone",
      marketingConsent: true,
      consent: true,
    });

    // 상담 신청은 성공적으로 완료되고 토큰 반환
    expect(result.id).toBe("consult-new-999");
    expect(result.portalToken).toBeDefined();
  });
});
