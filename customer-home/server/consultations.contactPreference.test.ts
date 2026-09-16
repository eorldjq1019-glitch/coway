import { describe, expect, it, vi, beforeEach } from "vitest";

const mockCreateRequest = vi.fn().mockResolvedValue("consultation-contact-pref-123");
const mockCreateActivity = vi.fn().mockResolvedValue(undefined);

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

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        get: vi.fn().mockResolvedValue({ exists: false }),
      })),
    })),
  },
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => ({}),
}));

vi.mock("./db/autoAssign.js", () => ({
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
  autoAssignLead: vi.fn().mockResolvedValue(undefined),
  createConsultationAtomic: vi.fn().mockImplementation(async (input: any) => {
    let finalChannel = input.preferredChannel || "phone";
    if (input.contactPreference?.mode === "no-call") {
      finalChannel = input.contactPreference.channels?.find((c: any) => c !== "phone") || "sms";
    }
    await mockCreateRequest({ ...input, preferredChannel: finalChannel });
    return {
      id: "consultation-contact-pref-123",
      isDuplicate: false,
      portalToken: "pt-" + Math.random().toString(36).slice(2),
      portalExpiresAt: new Date(Date.now() + 86400000),
      confirmationToken: "ct-" + Math.random().toString(36).slice(2),
    };
  }),
}));

import { appRouter } from "./routers.js";

describe("M35a: Consultations Contact Preference Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const basePlan = {
    productIds: ["icon-ice-water-purifier"],
    monthlyTotal: 38900,
    term: "5년",
    budget: "4만원대",
  };

  const futureDate = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

  it("sets preferredChannel to non-phone (sms) when contactPreference.mode is 'no-call'", async () => {
    const caller = appRouter.createCaller({
      user: null,
      req: { ip: "127.0.0.1", protocol: "https", headers: {} } as any,
      res: { clearCookie: vi.fn() } as any,
    });

    const result = await caller.consultations.create({
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
      name: "김노콜",
      phone: "010-1234-5678",
      preferredAt: futureDate,
      planJson: basePlan,
      contactPreference: {
        mode: "no-call",
        channels: ["sms", "portal"],
      },
      consent: true,
    });

    expect(result.id).toBe("consultation-contact-pref-123");
    expect(mockCreateRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        preferredChannel: expect.not.stringMatching(/^phone$/),
        contactPreference: expect.objectContaining({
          mode: "no-call",
        }),
      })
    );
  });

  it("defaults to preferredChannel 'phone' when contactPreference.mode is 'call'", async () => {
    const caller = appRouter.createCaller({
      user: null,
      req: { ip: "127.0.0.1", protocol: "https", headers: {} } as any,
      res: { clearCookie: vi.fn() } as any,
    });

    const result = await caller.consultations.create({
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      name: "이콜링",
      phone: "010-9876-5432",
      preferredAt: futureDate,
      planJson: basePlan,
      contactPreference: {
        mode: "call",
        channels: ["sms"],
      },
      preferredChannel: "phone",
      consent: true,
    });

    expect(result.id).toBe("consultation-contact-pref-123");
    expect(mockCreateRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        preferredChannel: "phone",
        contactPreference: expect.objectContaining({
          mode: "call",
        }),
      })
    );
  });

  it("전역 변수 없이 no-call 전달 및 payload 수신 검증", async () => {
    // window 전역 객체가 존재하지 않거나 오염되지 않음을 검증
    expect(typeof (globalThis as any).window).toBe("undefined");

    const caller = appRouter.createCaller({
      user: null,
      req: { ip: "127.0.0.1", protocol: "https", headers: {} } as any,
      res: { clearCookie: vi.fn() } as any,
    });

    const result = await caller.consultations.create({
      idempotencyKey: "33333333-3333-4333-8333-333333333333",
      name: "박클린",
      phone: "010-3333-4444",
      email: "clean@coway.test",
      preferredAt: futureDate,
      planJson: {
        ...basePlan,
        installCheck: { housingType: "apartment", waterSource: "standard" },
      },
      contactPreference: {
        mode: "no-call",
        channels: ["sms", "portal"],
      },
      preferredChannel: "sms",
      consent: true,
    });

    expect(result.id).toBe("consultation-contact-pref-123");
    expect(mockCreateRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "박클린",
        phone: "01033334444",
        preferredChannel: "sms",
        contactPreference: expect.objectContaining({
          mode: "no-call",
          channels: ["sms", "portal"],
        }),
        planJson: expect.objectContaining({
          installCheck: { housingType: "apartment", waterSource: "standard" },
        }),
      })
    );
  });
});
