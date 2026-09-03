import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { maskPartnerName } from "./routers/products";
import { firestore } from "./_core/firestore";

vi.mock("./_core/firestore", () => {
  const mockCollection = vi.fn();
  return {
    firestore: {
      collection: mockCollection,
    },
  };
});

function makeContext(): TrpcContext {
  return {
    user: null,
    req: { headers: {} } as unknown as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("파트너스 추천인 코드 실시간 검증 및 마스킹 테스트 (P-C/P6)", () => {
  const caller = appRouter.createCaller(makeContext());

  it("maskPartnerName: 성명 길이에 따라 올바르게 마스킹되어야 한다", () => {
    expect(maskPartnerName("김철")).toBe("김*");
    expect(maskPartnerName("홍길동")).toBe("홍*동");
    expect(maskPartnerName("남궁민수")).toBe("남**수");
    expect(maskPartnerName("코웨이파트너")).toBe("코****너");
    expect(maskPartnerName("")).toBe("파트너");
  });

  it("유효하고 활성화된 추천인 코드 조회 시 valid=true 및 마스킹된 파트너명이 반환되어야 한다", async () => {
    vi.mocked(firestore.collection).mockReturnValue({
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: vi.fn().mockResolvedValue({
        empty: false,
        docs: [
          {
            data: () => ({
              code: "CW123456",
              partnerName: "홍길동",
              enabled: true,
            }),
          },
        ],
      }),
    } as any);

    const res = await caller.products.validateReferralCode({ code: "CW123456" });
    expect(res).toEqual({
      valid: true,
      code: "CW123456",
      partnerName: "홍*동",
    });
  });

  it("비활성화(만료)된 추천인 코드 조회 시 valid=false, reason='expired'가 반환되어야 한다", async () => {
    vi.mocked(firestore.collection).mockReturnValue({
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: vi.fn().mockResolvedValue({
        empty: false,
        docs: [
          {
            data: () => ({
              code: "CW_EXPIRED",
              partnerName: "이순신",
              enabled: false,
            }),
          },
        ],
      }),
    } as any);

    const res = await caller.products.validateReferralCode({ code: "CW_EXPIRED" });
    expect(res).toEqual({
      valid: false,
      reason: "expired",
    });
  });

  it("존재하지 않는 추천인 코드 조회 시 valid=false, reason='not_found'가 반환되어야 한다", async () => {
    vi.mocked(firestore.collection).mockReturnValue({
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: vi.fn().mockResolvedValue({
        empty: true,
        docs: [],
      }),
    } as any);

    const res = await caller.products.validateReferralCode({ code: "UNKNOWN_CODE" });
    expect(res).toEqual({
      valid: false,
      reason: "not_found",
    });
  });
});
