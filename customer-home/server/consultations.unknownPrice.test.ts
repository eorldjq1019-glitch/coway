import { describe, expect, it, vi, beforeEach } from "vitest";

const mockAtomic = vi.fn().mockImplementation(async (input: any) => ({
  id: input.idempotencyKey || "consultation-mock-unknown",
  isDuplicate: false,
  portalToken: "tok",
  portalExpiresAt: new Date(),
  confirmationToken: "ctok",
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        get: vi.fn().mockResolvedValue({ exists: false, data: () => ({}) }),
        set: vi.fn().mockResolvedValue(undefined),
        update: vi.fn().mockResolvedValue(undefined),
      })),
    })),
    runTransaction: vi.fn(),
  },
}));

vi.mock("./db.js", () => ({
  createConsultationRequest: vi.fn().mockResolvedValue("req-123"),
  createConsultationActivity: vi.fn().mockResolvedValue(undefined),
  getConsultationRequestById: vi.fn(),
  listUsers: vi.fn().mockResolvedValue([]),
  createOperatorNotification: vi.fn().mockResolvedValue(undefined),
  queueLeadAutomations: vi.fn().mockResolvedValue(undefined),
  recordReferralUsage: vi.fn().mockResolvedValue(undefined),
  validateReferralCode: vi.fn().mockResolvedValue({ valid: false }),
  createAuditLog: vi.fn().mockResolvedValue("log-1"),
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => ({}),
}));

vi.mock("./db/autoAssign.dedup.js", () => ({
  findLegacyLeadIdOutsideTx: vi.fn().mockResolvedValue(null),
  findDuplicateInTx: vi.fn().mockResolvedValue({ isDuplicate: false }),
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
  recordLeadGuard: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/rateGuard.js", () => ({
  checkPhoneRateGuard: vi.fn().mockResolvedValue({ allowed: true }),
  rateGuard: { checkPhoneRateGuard: vi.fn().mockResolvedValue({ allowed: true }) },
}));

vi.mock("./db/slaConfig.js", () => ({
  getSlaMinutes: vi.fn().mockResolvedValue(60),
}));

vi.mock("./db/autoAssign.js", () => ({
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
  autoAssignLead: vi.fn().mockResolvedValue(undefined),
  createConsultationAtomic: (...args: any[]) => mockAtomic(...args),
}));

import { appRouter } from "./routers.js";

describe("consultations.unknownPrice: LeadInputSchema planJson.unknownPriceCount 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const futureDate = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

  it("unknownPriceCount가 유효한 정수(0~30)일 때 createConsultationAtomic에 온전히 저장 전달", async () => {
    const caller = appRouter.createCaller({
      user: null,
      req: { ip: "127.0.0.1", protocol: "https", headers: {} } as any,
      res: { clearCookie: vi.fn() } as any,
    });

    const res = await caller.consultations.create({
      idempotencyKey: "11111111-2222-4333-8444-555555555555",
      name: "홍길동",
      phone: "010-1234-5678",
      preferredAt: futureDate,
      consent: true,
      planJson: {
        productIds: ["p-water-01"],
        monthlyTotal: 0,
        unknownPriceCount: 2,
      },
    });

    expect(res.id).toBe("11111111-2222-4333-8444-555555555555");
    expect(mockAtomic).toHaveBeenCalledTimes(1);
    const passedInput = mockAtomic.mock.calls[0][0];
    expect(passedInput.planJson.unknownPriceCount).toBe(2);
    expect(passedInput.planJson.monthlyTotal).toBe(0);
  });

  it("unknownPriceCount가 없을 때도 정상 통과", async () => {
    const caller = appRouter.createCaller({
      user: null,
      req: { ip: "127.0.0.1", protocol: "https", headers: {} } as any,
      res: { clearCookie: vi.fn() } as any,
    });

    await caller.consultations.create({
      idempotencyKey: "22222222-3333-4444-8555-666666666666",
      name: "홍길동",
      phone: "010-1234-5678",
      preferredAt: futureDate,
      consent: true,
      planJson: {
        productIds: ["p-water-01"],
        monthlyTotal: 25000,
      },
    });

    expect(mockAtomic).toHaveBeenCalledTimes(1);
    const passedInput = mockAtomic.mock.calls[0][0];
    expect(passedInput.planJson.unknownPriceCount).toBeUndefined();
  });

  it("unknownPriceCount 범위 초과(31) 또는 음수(-1) 시 검증 실패", async () => {
    const caller = appRouter.createCaller({
      user: null,
      req: { ip: "127.0.0.1", protocol: "https", headers: {} } as any,
      res: { clearCookie: vi.fn() } as any,
    });

    await expect(
      caller.consultations.create({
        idempotencyKey: "33333333-4444-4555-8666-777777777777",
        name: "홍길동",
        phone: "010-1234-5678",
        preferredAt: futureDate,
        consent: true,
        planJson: {
          productIds: ["p-water-01"],
          monthlyTotal: 0,
          unknownPriceCount: 31,
        },
      })
    ).rejects.toThrow();

    await expect(
      caller.consultations.create({
        idempotencyKey: "44444444-5555-4666-8777-888888888888",
        name: "홍길동",
        phone: "010-1234-5678",
        preferredAt: futureDate,
        consent: true,
        planJson: {
          productIds: ["p-water-01"],
          monthlyTotal: 0,
          unknownPriceCount: -1,
        },
      })
    ).rejects.toThrow();
  });
});
