import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockVerifyPartnerPortalToken, mockGetPartnerReviewPublic, mockAssertRateLimit } = vi.hoisted(() => ({
  mockVerifyPartnerPortalToken: vi.fn(),
  mockGetPartnerReviewPublic: vi.fn(),
  mockAssertRateLimit: vi.fn(),
}));

vi.mock("./db/partnerPortal.js", () => ({
  verifyPartnerPortalToken: (token: string) => mockVerifyPartnerPortalToken(token),
  generatePartnerPortalToken: vi.fn(),
  recordPortalToken: vi.fn(),
  resolvePartnerBranchId: vi.fn(),
  getPartnerPortalSummary: vi.fn(),
  getPartnerPortalInbox: vi.fn(),
  referralCodeOwner: vi.fn(),
}));

vi.mock("./db/partnerOnboarding.js", () => ({
  getPartnerReviewPublic: (partnerId: string) => mockGetPartnerReviewPublic(partnerId),
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: () => mockAssertRateLimit(),
}));

vi.mock("./routers/securityMfa.js", () => ({
  getClientIp: () => "127.0.0.1",
}));

import { partnerPortalRouter } from "./routers/partnerPortal.js";

describe("PL-PT1: partnerPortal.reviewStatus procedure", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws UNAUTHORIZED if token is invalid or expired", async () => {
    mockVerifyPartnerPortalToken.mockResolvedValueOnce(null);

    const caller = partnerPortalRouter.createCaller({
      req: { ip: "127.0.0.1" } as any,
      res: {} as any,
      user: null as any,
    });

    await expect(caller.reviewStatus({ token: "invalid-token" })).rejects.toThrow(
      "링크가 만료되었습니다. 담당자에게 새 링크를 요청하세요"
    );
  });

  it("returns exactly 5 public fields and NEVER returns reviewNotes or reviewerId", async () => {
    mockVerifyPartnerPortalToken.mockResolvedValueOnce({
      partnerId: "partner-123",
      branchId: "branch-abc",
      code: "CODE123",
      jti: "jti-1",
    });

    const reviewedAtDate = new Date("2026-10-20T10:00:00.000Z");
    mockGetPartnerReviewPublic.mockResolvedValueOnce({
      reviewStatus: "approved",
      idVerified: true,
      bankAccountVerified: true,
      trainingCompleted: true,
      reviewedAt: reviewedAtDate,
    });

    const caller = partnerPortalRouter.createCaller({
      req: { ip: "127.0.0.1" } as any,
      res: {} as any,
      user: null as any,
    });

    const result = await caller.reviewStatus({ token: "valid-token" });

    expect(mockGetPartnerReviewPublic).toHaveBeenCalledWith("partner-123");
    expect(result).toEqual({
      reviewStatus: "approved",
      idVerified: true,
      bankAccountVerified: true,
      trainingCompleted: true,
      reviewedAt: reviewedAtDate,
    });

    // Exact key check: reviewNotes, reviewerId must NEVER exist
    const keys = Object.keys(result).sort();
    expect(keys).toEqual([
      "bankAccountVerified",
      "idVerified",
      "reviewStatus",
      "reviewedAt",
      "trainingCompleted",
    ]);
    expect((result as any).reviewNotes).toBeUndefined();
    expect((result as any).reviewerId).toBeUndefined();
  });

  it("returns default values when no review document exists", async () => {
    mockVerifyPartnerPortalToken.mockResolvedValueOnce({
      partnerId: "partner-new",
      branchId: "branch-abc",
      code: "CODE123",
      jti: "jti-2",
    });

    mockGetPartnerReviewPublic.mockResolvedValueOnce({
      reviewStatus: "pending",
      idVerified: false,
      bankAccountVerified: false,
      trainingCompleted: false,
      reviewedAt: null,
    });

    const caller = partnerPortalRouter.createCaller({
      req: { ip: "127.0.0.1" } as any,
      res: {} as any,
      user: null as any,
    });

    const result = await caller.reviewStatus({ token: "valid-token" });

    expect(result).toEqual({
      reviewStatus: "pending",
      idVerified: false,
      bankAccountVerified: false,
      trainingCompleted: false,
      reviewedAt: null,
    });
  });
});
