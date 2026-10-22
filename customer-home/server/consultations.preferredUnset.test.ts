import { describe, expect, it, vi, beforeEach } from "vitest";

const capturedAtomicInputs: any[] = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: vi.fn(async () => ({ docs: [], size: 0 })),
      doc: vi.fn(() => ({
        get: vi.fn().mockResolvedValue({ exists: false }),
        set: vi.fn().mockResolvedValue(undefined),
        update: vi.fn().mockResolvedValue(undefined),
      })),
    })),
  },
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/rateGuard.js", () => ({
  rateGuard: {
    checkPhoneRateGuard: vi.fn().mockResolvedValue({ allowed: true }),
  },
}));

vi.mock("./db.js", () => ({
  createConsultationRequest: vi.fn(),
  createConsultationActivity: vi.fn().mockResolvedValue(undefined),
  getConsultationRequestById: vi.fn(),
  listUsers: vi.fn().mockResolvedValue([]),
  createOperatorNotification: vi.fn().mockResolvedValue(undefined),
  queueLeadAutomations: vi.fn().mockResolvedValue(undefined),
  recordReferralUsage: vi.fn().mockResolvedValue(undefined),
  validateReferralCode: vi.fn().mockResolvedValue({ valid: false }),
  createAuditLog: vi.fn().mockResolvedValue("log-1"),
  onReferralConsultation: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/autoAssign.js", () => ({
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
  autoAssignLead: vi.fn().mockResolvedValue(undefined),
  createConsultationAtomic: vi.fn().mockImplementation(async (input: any) => {
    capturedAtomicInputs.push(input);
    return {
      id: input?.idempotencyKey || "test-lead-id",
      isDuplicate: false,
      portalToken: "pt-token-12345678901234",
      portalExpiresAt: new Date(Date.now() + 86400000),
      confirmationToken: "ct-token-12345678901234",
    };
  }),
}));

vi.mock("./db/legalDocs.js", () => ({
  getPublishedLegalDoc: vi.fn().mockResolvedValue({ docId: "terms", version: 1 }),
  getEffectiveLegalDoc: vi.fn().mockResolvedValue(null),
}));

import { consultationsRouter } from "./routers/consultations.js";

describe("consultations.create planJson.preferredTimeUnset", () => {
  beforeEach(() => {
    capturedAtomicInputs.length = 0;
  });

  const baseInput = {
    idempotencyKey: "11111111-1111-4111-8111-111111111111",
    name: "홍길동",
    phone: "01012345678",
    preferredAt: new Date(Date.now() + 3600000).toISOString(),
    consent: true as const,
  };

  it("planJson.preferredTimeUnset: true 가 저장 문서 planJson 에 남는다 (zod 통과)", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await caller.create({
      ...baseInput,
      planJson: {
        productIds: ["coway-icon-water"],
        monthlyTotal: 31900,
        preferredTimeUnset: true,
      },
    });

    expect(capturedAtomicInputs.length).toBe(1);
    expect(capturedAtomicInputs[0].planJson.preferredTimeUnset).toBe(true);
  });

  it("planJson.preferredTimeUnset 미전송 시 planJson 에 키가 존재하지 않는다", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await caller.create({
      ...baseInput,
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      planJson: {
        productIds: ["coway-icon-water"],
        monthlyTotal: 31900,
      },
    });

    expect(capturedAtomicInputs.length).toBe(1);
    expect("preferredTimeUnset" in capturedAtomicInputs[0].planJson).toBe(false);
  });
});
