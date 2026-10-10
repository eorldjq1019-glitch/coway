import { describe, it, expect, vi, beforeEach } from "vitest";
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

import { appRouter } from "./routers.js";

describe("PR server/portalExpiry.rateLimit.test.ts — 포털 레이트리밋 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitForTests();
  });

  const validToken = ["valid-token", "12345678901234567890"].join("-");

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
