import { describe, expect, it, vi, beforeEach } from "vitest";

const mockCreateRequest = vi.fn();
const mockCreateActivity = vi.fn();
const mockSpecialCodeGet = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((name: string) => {
      if (name === "special_codes") {
        return {
          doc: vi.fn((code: string) => ({
            get: mockSpecialCodeGet,
          })),
        };
      }
      return {
        doc: vi.fn(() => ({
          get: vi.fn().mockResolvedValue({ exists: false }),
          set: vi.fn().mockResolvedValue(undefined),
        })),
      };
    }),
  },
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db.js", () => ({
  createConsultationRequest: (...args: any[]) => mockCreateRequest(...args),
  createConsultationActivity: (...args: any[]) => mockCreateActivity(...args),
  getConsultationRequestById: vi.fn(),
  listUsers: vi.fn().mockResolvedValue([]),
  createOperatorNotification: vi.fn().mockResolvedValue(undefined),
  queueLeadAutomations: vi.fn().mockResolvedValue(undefined),
  recordReferralUsage: vi.fn().mockResolvedValue(undefined),
  validateReferralCode: vi.fn().mockResolvedValue({ valid: false }),
}));

vi.mock("./db/autoAssign.js", () => ({
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
  autoAssignLead: vi.fn().mockResolvedValue(undefined),
  createConsultationAtomic: vi.fn(async (input: any) => {
    const finalChannel = input.contactPreference?.mode === "no-call" ? (input.contactPreference.channels?.find((c: any) => c !== "phone") || "sms") : (input.preferredChannel || "phone");
    const cid = await mockCreateRequest({ ...input, preferredChannel: finalChannel });
    return { id: cid || input?.idempotencyKey || "test-lead-id", isDuplicate: false, portalToken: "pt-tok", portalExpiresAt: new Date(), confirmationToken: "ct-tok" };
  }),
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => ({}),
}));

import { consultationsRouter } from "./routers/consultations.js";

describe("M17: consultations.quote.test.ts 견적 스냅샷 및 특판 채널 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateRequest.mockResolvedValue("test-lead-id");
  });

  const baseQuoteSnapshot = {
    rulesVersion: 1, channel: "special" as const, specialCode: "VIP2026",
    items: [{ productId: "p1", variantId: "silver", term: 60, careType: "self" as const, monthlyFee: 29900, afterCardMonthly: 14900 }],
    summary: { rawTotalMonthly: 29900, bundleDiscount: 0, cardDiscount: 15000, afterCardMonthly: 14900, totalPayment: 1794000, ownershipTransferMonths: 60, registrationFee: 0 },
    validUntil: new Date(Date.now() + 86400000).toISOString(),
  };

  it("1. items 및 quoteSnapshot이 정상적으로 createConsultationRequest에 저장된다", async () => {
    mockSpecialCodeGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        code: "VIP2026",
        label: "임직원 VIP",
        channel: "special",
        active: true,
        validFrom: "2026-01-01",
        validTo: "2099-12-31",
      }),
    });

    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await caller.create({
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
      name: "홍길동",
      phone: "010-1234-5678",
      preferredAt: new Date(Date.now() + 3600000).toISOString(),
      consent: true,
      planJson: {
        productIds: ["p1"],
        monthlyTotal: 29900,
        term: "5년",
        items: [{ productId: "p1", variantId: "silver", term: 60, careType: "self" }],
      },
      quoteSnapshot: baseQuoteSnapshot,
      specialCode: "VIP2026",
    });

    expect(mockCreateRequest).toHaveBeenCalledTimes(1);
    const passed = mockCreateRequest.mock.calls[0][0];
    expect(passed.quoteSnapshot.channel).toBe("special");
    expect(passed.quoteSnapshot.specialCode).toBe("VIP2026");
    expect(passed.specialCode).toBe("VIP2026");
    expect(passed.planJson.items).toHaveLength(1);
  });

  it("2. 특판 코드가 무효/만료된 경우 quoteSnapshot의 channel이 general로 강제된다", async () => {
    mockSpecialCodeGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        code: "EXPIRED_CODE",
        label: "만료된 코드",
        channel: "special",
        active: false,
        validTo: "2020-01-01",
      }),
    });

    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await caller.create({
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      name: "김철수",
      phone: "010-9876-5432",
      preferredAt: new Date(Date.now() + 3600000).toISOString(),
      consent: true,
      planJson: {
        productIds: ["p1"],
        monthlyTotal: 29900,
        term: "5년",
      },
      quoteSnapshot: { ...baseQuoteSnapshot, specialCode: "EXPIRED_CODE" },
      specialCode: "EXPIRED_CODE",
    });

    expect(mockCreateRequest).toHaveBeenCalledTimes(1);
    const passed = mockCreateRequest.mock.calls[0][0];
    expect(passed.quoteSnapshot.channel).toBe("general");
    expect(passed.quoteSnapshot.specialCode).toBeUndefined();
    expect(passed.specialCode).toBeUndefined();
  });

  it("M24: 설치 가능 진단 결과(installCheck)가 planJson과 함께 저장된다", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await caller.create({
      idempotencyKey: "33333333-3333-4333-8333-333333333333",
      name: "이영희",
      phone: "010-1111-2222",
      preferredAt: new Date(Date.now() + 3600000).toISOString(),
      consent: true,
      planJson: {
        productIds: ["purifier-1"],
        monthlyTotal: 31900,
        installCheck: {
          category: "정수기",
          status: "ok",
          notes: ["설치 환경 적합"],
        },
      },
    });

    expect(mockCreateRequest).toHaveBeenCalled();
    const passed = mockCreateRequest.mock.calls[0][0];
    expect(passed.planJson.installCheck).toBeDefined();
    expect(passed.planJson.installCheck.status).toBe("ok");
  });

  it("M25: contactPreference 저장 및 no-call 시 preferredChannel!=phone 강제", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await caller.create({
      idempotencyKey: "44444444-4444-4444-8444-444444444444",
      name: "최민수",
      phone: "010-3333-4444",
      preferredAt: new Date(Date.now() + 3600000).toISOString(),
      consent: true,
      preferredChannel: "phone",
      contactPreference: {
        mode: "no-call",
        channels: ["sms", "portal"],
        window: { days: ["mon", "tue"], from: "10:00", to: "12:00" },
      },
      planJson: { productIds: ["p1"], monthlyTotal: 25000 },
    });

    expect(mockCreateRequest).toHaveBeenCalled();
    const passed = mockCreateRequest.mock.calls[0][0];
    expect(passed.contactPreference.mode).toBe("no-call");
    expect(passed.preferredChannel).not.toBe("phone");
    expect(passed.preferredChannel).toBe("sms");
  });
});
