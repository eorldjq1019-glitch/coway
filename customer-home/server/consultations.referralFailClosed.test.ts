import { describe, expect, it, vi, beforeEach } from "vitest";

const mockValidateReferralCode = vi.fn();
const mockRecordReferralUsage = vi.fn();
const mockOnDuplicateConsultation = vi.fn();
const mockOnReferralConsultation = vi.fn();
const mockAtomic = vi.fn();

vi.mock("./db.js", () => ({
  createConsultationRequest: vi.fn().mockResolvedValue("req-123"),
  createConsultationActivity: vi.fn().mockResolvedValue(undefined),
  getConsultationRequestById: vi.fn(),
  listUsers: vi.fn().mockResolvedValue([]),
  createOperatorNotification: vi.fn().mockResolvedValue(undefined),
  queueLeadAutomations: vi.fn().mockResolvedValue(undefined),
  recordReferralUsage: (...args: any[]) => mockRecordReferralUsage(...args),
  validateReferralCode: (...args: any[]) => mockValidateReferralCode(...args),
}));

vi.mock("./db/referralGuards.js", () => ({
  onDuplicateConsultation: (...args: any[]) => mockOnDuplicateConsultation(...args),
  onReferralConsultation: (...args: any[]) => mockOnReferralConsultation(...args),
}));

vi.mock("./db/autoAssign.js", () => ({
  createConsultationAtomic: (...args: any[]) => mockAtomic(...args),
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
  autoAssignLead: vi.fn().mockResolvedValue(undefined),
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
  },
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => ({}),
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

import { appRouter } from "./routers.js";

describe("consultations.referralFailClosed: 추천 코드 fail-closed 무결성 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAtomic.mockResolvedValue({
      id: "consultation-lead-123",
      isDuplicate: false,
      portalToken: "tok",
      portalExpiresAt: new Date(),
      confirmationToken: "ctok",
    });
  });

  const futureDate = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  const basePlan = {
    productIds: ["icon-ice-water-purifier"],
    monthlyTotal: 38900,
  };

  const createCaller = () =>
    appRouter.createCaller({
      user: null,
      req: { ip: "127.0.0.1", protocol: "https", headers: {} } as any,
      res: { clearCookie: vi.fn() } as any,
    });

  it("(a) 유효 코드 -> 문서 referralCode = 정식 코드·usage 1회", async () => {
    mockValidateReferralCode.mockResolvedValue({ valid: true, code: "CANONICAL123" });
    mockRecordReferralUsage.mockResolvedValue("usage-1");

    const caller = createCaller();
    await caller.consultations.create({
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
      name: "유효고객",
      phone: "010-1234-5678",
      preferredAt: futureDate,
      referralCode: "canonical123",
      planJson: basePlan,
      consent: true,
    });

    expect(mockAtomic).toHaveBeenCalled();
    const passedInput = mockAtomic.mock.calls[0][0];
    expect(passedInput.referralCode).toBe("CANONICAL123");
    expect(mockRecordReferralUsage).toHaveBeenCalledTimes(1);
    expect(mockRecordReferralUsage).toHaveBeenCalledWith(
      expect.objectContaining({
        referralCode: "CANONICAL123",
        consultationId: "consultation-lead-123",
      })
    );
  });

  it("(b) 무효 코드(validateReferralCode valid:false) -> 문서 referralCode null(undefined 전달로 덮어씀)·usage 0회", async () => {
    mockValidateReferralCode.mockResolvedValue({ valid: false });

    const caller = createCaller();
    await caller.consultations.create({
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      name: "무효고객",
      phone: "010-1234-5678",
      preferredAt: futureDate,
      referralCode: "INVALID_CODE_XYZ",
      planJson: basePlan,
      consent: true,
    });

    expect(mockAtomic).toHaveBeenCalled();
    const passedInput = mockAtomic.mock.calls[0][0];
    // 원 입력값이 아니라 effectiveReferralCode(undefined)가 전달되어 docData 저장 시 null이 됨
    expect(passedInput.referralCode).toBeUndefined();
    expect(passedInput.referralCode ?? null).toBeNull();
    expect(mockRecordReferralUsage).toHaveBeenCalledTimes(0);
  });

  it("(c) 검증 예외 -> 문서 referralCode null·usage 0회", async () => {
    mockValidateReferralCode.mockRejectedValue(new Error("Firestore timeout"));

    const caller = createCaller();
    await caller.consultations.create({
      idempotencyKey: "33333333-3333-4333-8333-333333333333",
      name: "예외고객",
      phone: "010-1234-5678",
      preferredAt: futureDate,
      referralCode: "ERROR_PRONE_CODE",
      planJson: basePlan,
      consent: true,
    });

    expect(mockAtomic).toHaveBeenCalled();
    const passedInput = mockAtomic.mock.calls[0][0];
    expect(passedInput.referralCode).toBeUndefined();
    expect(passedInput.referralCode ?? null).toBeNull();
    expect(mockRecordReferralUsage).toHaveBeenCalledTimes(0);
  });

  it("(d) 중복 접수 + 무효 코드 -> onDuplicateConsultation newCode null", async () => {
    mockValidateReferralCode.mockResolvedValue({ valid: false });
    mockAtomic.mockResolvedValue({
      id: "existing-consultation-999",
      isDuplicate: true,
    });

    const caller = createCaller();
    const result = await caller.consultations.create({
      idempotencyKey: "44444444-4444-4444-8444-444444444444",
      name: "중복고객",
      phone: "010-1234-5678",
      preferredAt: futureDate,
      referralCode: "INVALID_CODE_DUP",
      planJson: basePlan,
      consent: true,
    });

    expect(result.isDuplicate).toBe(true);
    expect(mockOnDuplicateConsultation).toHaveBeenCalledTimes(1);
    expect(mockOnDuplicateConsultation).toHaveBeenCalledWith({
      existingId: "existing-consultation-999",
      newCode: null,
    });
    expect(mockRecordReferralUsage).toHaveBeenCalledTimes(0);
  });
});
