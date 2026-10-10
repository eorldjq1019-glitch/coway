import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { resetRateLimitForTests } from "./rateLimit.js";
import { TRPCError } from "@trpc/server";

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
import { appRouter } from "./routers.js";

function makeDoc(id: string, data: any) {
  return {
    id,
    data: () => data,
    ref: { update: vi.fn() },
  };
}

describe("PR server/portalExpiry.test.ts — 토큰 만료 및 레이트리밋 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitForTests();
  });

  const validToken = "valid-token-12345678901234567890";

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

  it("(d) 61번째 호출 시 레이트리밋 TOO_MANY_REQUESTS 오류 발생", async () => {
    const caller = appRouter.createCaller({
      req: { ip: "203.0.113.42" },
    } as any);

    // 60회 성공 호출 (Firestore mock은 빈 결과 반환하여 빠른 처리)
    mockGet.mockResolvedValue({ empty: true, docs: [] });

    for (let i = 0; i < 60; i++) {
      await caller.public.customerPortal({ token: validToken });
    }

    // 61번째 호출 시 레이트리밋 오류 발생 확인
    let errD: any;
    try {
      await caller.public.customerPortal({ token: validToken });
      expect.fail("should throw");
    } catch (err: any) {
      errD = err;
    }
    expect(errD).toBeInstanceOf(TRPCError);
    expect(errD.code).toBe("TOO_MANY_REQUESTS");
  });

  it("(e) completion·customerPortal·survey 세 버킷이 서로 독립(한 엔드포인트 60회 소진 후 다른 엔드포인트는 통과)", async () => {
    const caller = appRouter.createCaller({
      req: { ip: "203.0.113.88" },
    } as any);

    mockGet.mockResolvedValue({ empty: true, docs: [] });

    // 1. customerPortal 60회 호출하여 customer 버킷 소진
    for (let i = 0; i < 60; i++) {
      await caller.public.customerPortal({ token: validToken });
    }
    let errE1: any;
    try {
      await caller.public.customerPortal({ token: validToken });
      expect.fail("should throw");
    } catch (err: any) {
      errE1 = err;
    }
    expect(errE1).toBeInstanceOf(TRPCError);
    expect(errE1.code).toBe("TOO_MANY_REQUESTS");

    // 2. 같은 IP이지만 completion 및 survey 버킷은 독립적이므로 정상 통과해야 함
    await expect(caller.public.completion({ token: validToken })).resolves.not.toThrow();
    await expect(caller.public.survey({ token: validToken })).resolves.not.toThrow();

    // 3. completion 59회 추가 호출 (총 60회 소진) 후 61번째는 TOO_MANY_REQUESTS
    for (let i = 0; i < 59; i++) {
      await caller.public.completion({ token: validToken });
    }
    let errE2: any;
    try {
      await caller.public.completion({ token: validToken });
      expect.fail("should throw");
    } catch (err: any) {
      errE2 = err;
    }
    expect(errE2).toBeInstanceOf(TRPCError);
    expect(errE2.code).toBe("TOO_MANY_REQUESTS");

    // 4. survey는 아직 1회만 호출되었으므로 여전히 정상 통과해야 함
    await expect(caller.public.survey({ token: validToken })).resolves.not.toThrow();
  });
});
