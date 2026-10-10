import { beforeEach, describe, expect, it, vi } from "vitest";
import { sealLeadToken } from "./db/leadTokenSeal.js";
import { hashLeadToken } from "../shared/tokenHash.js";

const {
  createConsultationRequest,
  createConsultationActivity,
  getConsultationRequestById,
  validateReferralCode,
  queueLeadAutomations,
  createOperatorNotification,
  listUsers,
  createConsultationAtomic,
  autoAssignLead,
  getAutoAssignConfig,
} = vi.hoisted(() => ({
  createConsultationRequest: vi.fn(),
  createConsultationActivity: vi.fn(),
  getConsultationRequestById: vi.fn(),
  validateReferralCode: vi.fn(),
  queueLeadAutomations: vi.fn(),
  createOperatorNotification: vi.fn(),
  listUsers: vi.fn(),
  createConsultationAtomic: vi.fn(),
  autoAssignLead: vi.fn().mockResolvedValue({ assigned: false, assigneeId: null }),
  getAutoAssignConfig: vi.fn().mockResolvedValue({ enabled: false, mode: "roundRobin", onlyOnDuty: true }),
}));

vi.mock("./db", () => ({
  createConsultationRequest,
  createConsultationActivity,
  getConsultationRequestById,
  validateReferralCode,
  queueLeadAutomations,
  createOperatorNotification,
  listUsers,
}));

vi.mock("./db/syncFailures", () => ({
  recordSyncFailure: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/autoAssign", () => ({
  createConsultationAtomic,
  autoAssignLead,
  getAutoAssignConfig,
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/rateGuard", () => ({
  rateGuard: {
    checkPhoneRateGuard: vi.fn().mockResolvedValue({ allowed: true }),
  },
  checkPhoneRateGuard: vi.fn().mockResolvedValue({ allowed: true }),
  hashPhoneNumber: vi.fn((p) => p),
}));

vi.mock("./_core/supabase", () => ({
  getSupabaseClient: vi.fn(() => ({
    isConfigured: true,
    from: vi.fn(() => ({
      insert: vi.fn().mockResolvedValue({ data: [], error: null }),
    })),
  })),
  isSupabaseConfigured: vi.fn(() => true),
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

import { appRouter } from "./routers";

function createContext() {
  return {
    user: { openId: "agent-1", role: "agent", branchId: "branch-a" },
    req: { ip: "127.0.0.1", protocol: "https", headers: {} },
    res: { clearCookie: vi.fn() },
  } as any;
}

describe("consultations.create idempotency test", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates new consultation request when key does not conflict", async () => {
    createConsultationAtomic.mockResolvedValue({
      id: "req-id-123",
      isDuplicate: false,
      portalToken: "portal-tok",
      portalExpiresAt: new Date(),
      confirmationToken: "conf-tok",
    });
    listUsers.mockResolvedValue([
      { openId: "user-1", role: "agent", branchId: "branch-a" },
      { openId: "user-2", role: "pending", branchId: "branch-a" },
    ]);

    const caller = appRouter.createCaller(createContext());
    const idempotencyKey = "123e4567-e89b-12d3-a456-426614174000";

    const result = await caller.consultations.create({
      idempotencyKey,
      name: "홍길동",
      phone: "010-1234-5678",
      preferredAt: new Date(Date.now() + 86400000).toISOString(),
      planJson: { productIds: ["prod-1"], monthlyTotal: 29900 },
      consent: true,
    });

    expect(createConsultationAtomic).toHaveBeenCalledTimes(1);
    expect(createConsultationAtomic).toHaveBeenCalledWith(
      expect.objectContaining({
        idempotencyKey,
        name: "홍길동",
      })
    );
    expect(queueLeadAutomations).toHaveBeenCalledWith("req-id-123");
    expect(createOperatorNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientId: "user-1",
        type: "new_consultation",
        entityId: "req-id-123",
      })
    );
    expect(result.id).toBe("req-id-123");
  });

  it("returns existing consultation request when ALREADY_EXISTS code 6 is encountered", async () => {
    const idempotencyKey = "123e4567-e89b-12d3-a456-426614174000";
    const existingDate = new Date();

    createConsultationAtomic.mockRejectedValueOnce(
      Object.assign(new Error("Document already exists"), { code: 6 })
    );

    getConsultationRequestById.mockResolvedValue({
      id: "req-id-123",
      name: "홍길동",
      phone: "01012345678",
      preferredAt: existingDate,
      timezone: "Asia/Seoul",
      planJson: { productIds: ["prod-1"], monthlyTotal: 29900 },
      portalToken: sealLeadToken("existing-portal-token"),
      portalTokenHash: hashLeadToken("existing-portal-token"),
      portalExpiresAt: existingDate,
      consentAt: existingDate,
      status: "new",
      leadStage: "new",
      priority: "normal",
      preferredChannel: "phone",
      origin: "home_tour",
      contractReadiness: "consultation",
      branchId: "branch-a",
      idempotencyKey,
      createdAt: existingDate,
      updatedAt: existingDate,
    });

    const caller = appRouter.createCaller(createContext());

    const result = await caller.consultations.create({
      idempotencyKey,
      name: "홍길동",
      phone: "010-1234-5678",
      preferredAt: new Date(Date.now() + 86400000).toISOString(),
      planJson: { productIds: ["prod-1"], monthlyTotal: 29900 },
      consent: true,
    });

    expect(createConsultationAtomic).toHaveBeenCalledTimes(1);
    expect(getConsultationRequestById).toHaveBeenCalledWith(idempotencyKey);
    expect(queueLeadAutomations).not.toHaveBeenCalled();
    expect(createOperatorNotification).not.toHaveBeenCalled();
    expect(result.id).toBe("req-id-123");
    expect(result.portalToken).toBe("existing-portal-token");
  });

  it("fails zod validation when idempotencyKey is missing", async () => {
    const caller = appRouter.createCaller(createContext());

    await expect(
      caller.consultations.create({
        name: "홍길동",
        phone: "010-1234-5678",
        preferredAt: new Date(Date.now() + 86400000).toISOString(),
        planJson: { productIds: ["prod-1"], monthlyTotal: 29900 },
        consent: true,
      } as any)
    ).rejects.toThrow();
  });
});
