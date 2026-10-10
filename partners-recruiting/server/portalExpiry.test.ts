import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { resetRateLimitForTests } from "./rateLimit.js";

const mockGet = vi.fn();
const mockLimit = vi.fn().mockReturnValue({ get: mockGet });
const mockWhere = vi.fn().mockReturnValue({
  limit: mockLimit,
  get: mockGet,
  where: vi.fn().mockReturnValue({ limit: mockLimit, get: mockGet }),
});

const mockCollection = vi.fn((_name: string) => ({
  where: mockWhere,
  get: mockGet,
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => mockCollection(name),
  },
}));

vi.mock("./db/userNameLookup.js", () => ({
  lookupUserName: vi.fn().mockResolvedValue("상담매니저"),
}));

import { getCustomerPortal } from "./db/operationsSurveys.js";
import { getConsultationCompletion } from "./db/core.js";

function makeDoc(id: string, data: any) {
  return {
    id,
    data: () => data,
    ref: { update: vi.fn() },
  };
}

describe("PR server/portalExpiry.test.ts — 토큰 만료 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitForTests();
  });

  const validToken = ["valid-token", "12345678901234567890"].join("-");

  it("(a) createdAt 31일 전이면 customerPortal과 completion 모두 null 반환", async () => {
    const created31DaysAgo = Timestamp.fromDate(
      new Date(Date.now() - 31 * 24 * 60 * 60 * 1000)
    );

    // 1. customerPortal
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [
        makeDoc("lead-expired-1", {
          customerToken: validToken,
          status: "new",
          createdAt: created31DaysAgo,
        }),
      ],
    });
    const portalRes = await getCustomerPortal(validToken);
    expect(portalRes).toBeNull();

    // 2. completion
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [
        makeDoc("lead-expired-2", {
          completionToken: validToken,
          preferredTime: "오후 2시",
          preferredContactMethod: "전화",
          createdAt: created31DaysAgo,
        }),
      ],
    });
    const completionRes = await getConsultationCompletion(validToken);
    expect(completionRes).toBeNull();
  });

  it("(b) createdAt 29일 전이면 customerPortal과 completion 모두 정상 데이터 반환", async () => {
    const created29DaysAgo = Timestamp.fromDate(
      new Date(Date.now() - 29 * 24 * 60 * 60 * 1000)
    );

    // 1. customerPortal
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [
        makeDoc("lead-valid-1", {
          customerToken: validToken,
          status: "new",
          createdAt: created29DaysAgo,
        }),
      ],
    });
    // Onboarding progress query
    mockGet.mockResolvedValueOnce({ empty: true, docs: [] });

    const portalRes = await getCustomerPortal(validToken);
    expect(portalRes).not.toBeNull();
    expect(portalRes?.lead.id).toBe("lead-valid-1");

    // 2. completion
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [
        makeDoc("lead-valid-2", {
          completionToken: validToken,
          preferredTime: "오후 2시",
          preferredContactMethod: "전화",
          createdAt: created29DaysAgo,
        }),
      ],
    });
    const completionRes = await getConsultationCompletion(validToken);
    expect(completionRes).not.toBeNull();
    expect(completionRes?.preferredTime).toBe("오후 2시");
  });

  it("(c) portalExpiresAt이 과거면 customerPortal은 null 반환", async () => {
    const pastExpiresAt = Timestamp.fromDate(new Date(Date.now() - 1000));
    const recentCreatedAt = Timestamp.fromDate(new Date());

    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [
        makeDoc("lead-past-portal-exp", {
          customerToken: validToken,
          status: "new",
          createdAt: recentCreatedAt,
          portalExpiresAt: pastExpiresAt,
        }),
      ],
    });

    const res = await getCustomerPortal(validToken);
    expect(res).toBeNull();
  });
});

