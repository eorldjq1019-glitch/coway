import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  createConsultationRequest,
  createConsultationActivity,
  getConsultationRequestByIdempotencyKey,
  validateReferralCode,
} = vi.hoisted(() => ({
  createConsultationRequest: vi.fn(),
  createConsultationActivity: vi.fn(),
  getConsultationRequestByIdempotencyKey: vi.fn(),
  validateReferralCode: vi.fn(),
}));

vi.mock("./db", () => ({
  createConsultationRequest,
  createConsultationActivity,
  getConsultationRequestByIdempotencyKey,
  validateReferralCode,
}));

import { appRouter } from "./routers";

function createContext() {
  return {
    user: null,
    req: { ip: "127.0.0.1", protocol: "https", headers: {} },
    res: { clearCookie: vi.fn() },
  } as any;
}

describe("consultations.create idempotency test", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates new consultation request when idempotencyKey is not found", async () => {
    getConsultationRequestByIdempotencyKey.mockResolvedValue(null);
    createConsultationRequest.mockResolvedValue("req-id-123");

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

    expect(getConsultationRequestByIdempotencyKey).toHaveBeenCalledWith(idempotencyKey);
    expect(createConsultationRequest).toHaveBeenCalledTimes(1);
    expect(createConsultationRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        idempotencyKey,
        name: "홍길동",
      })
    );
    expect(result.id).toBe("req-id-123");
  });

  it("returns existing consultation request when idempotencyKey already exists without creating a duplicate", async () => {
    const idempotencyKey = "123e4567-e89b-12d3-a456-426614174000";
    const existingDate = new Date();

    getConsultationRequestByIdempotencyKey.mockResolvedValue({
      id: "req-id-123",
      name: "홍길동",
      phone: "01012345678",
      preferredAt: existingDate,
      timezone: "Asia/Seoul",
      planJson: { productIds: ["prod-1"], monthlyTotal: 29900 },
      portalToken: "existing-portal-token",
      portalExpiresAt: existingDate,
      consentAt: existingDate,
      status: "new",
      leadStage: "new",
      priority: "normal",
      preferredChannel: "phone",
      origin: "home_tour",
      contractReadiness: "consultation",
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

    expect(getConsultationRequestByIdempotencyKey).toHaveBeenCalledWith(idempotencyKey);
    expect(createConsultationRequest).not.toHaveBeenCalled();
    expect(result.id).toBe("req-id-123");
    expect(result.portalToken).toBe("existing-portal-token");
  });
});
