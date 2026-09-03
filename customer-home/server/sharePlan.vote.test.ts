import { describe, expect, it, vi, beforeEach } from "vitest";
import { addSharedPlanVote, containsPii } from "./db/sharedPlans.js";
import { firestore } from "./_core/firestore.js";

describe("M23: 공유 플랜 가족 투표 및 개인정보 방어 테스트 (sharePlan.vote.test.ts)", () => {
  it("1. 개인정보 패턴 거부: 전화번호나 이메일이 포함된 의견은 엄격 차단된다", async () => {
    expect(containsPii("좋아요 디자인 예쁩니다")).toBe(false);
    expect(containsPii("010-1234-5678로 연락주세요")).toBe(true);
    expect(containsPii("01012345678 문의")).toBe(true);
    expect(containsPii("문의는 test@coway.com 으로")).toBe(true);

    await expect(
      addSharedPlanVote({
        token: "tok-test",
        deviceId: "dev-1",
        productId: "p1",
        type: "like",
        comment: "010-9999-8888 연락 바람",
      })
    ).rejects.toThrow("개인정보를 포함할 수 없습니다");

    await expect(
      addSharedPlanVote({
        token: "tok-test",
        deviceId: "dev-1",
        productId: "p1",
        type: "like",
        comment: "myemail@gmail.com 으로 회신",
      })
    ).rejects.toThrow("개인정보를 포함할 수 없습니다");
  });

  it("2. 의견 길이 상한: 120자 초과 의견은 거부된다", async () => {
    const longComment = "가".repeat(121);
    await expect(
      addSharedPlanVote({
        token: "tok-test",
        deviceId: "dev-1",
        productId: "p1",
        type: "like",
        comment: longComment,
      })
    ).rejects.toThrow("최대 120자");
  });

  it("3. 만료된 공유 플랜 거부: 유효기간이 지난 토큰에는 투표할 수 없다", async () => {
    // Firestore 쿼리 목킹: 만료된 플랜 문서 반환
    const expiredDate = new Date(Date.now() - 1000 * 60 * 60 * 24); // 어제 만료
    const mockPlanDoc = {
      id: "doc-expired",
      data: () => ({
        token: "tok-expired",
        expiresAt: expiredDate,
      }),
      ref: {
        collection: () => ({
          count: () => ({ get: async () => ({ data: () => ({ count: 5 }) }) }),
        }),
      },
    };

    const spyWhere = vi.spyOn(firestore, "collection").mockReturnValue({
      where: () => ({
        limit: () => ({
          get: async () => ({
            empty: false,
            docs: [mockPlanDoc],
          }),
        }),
      }),
    } as any);

    await expect(
      addSharedPlanVote({
        token: "tok-expired",
        deviceId: "dev-1",
        productId: "p1",
        type: "like",
        comment: "좋아요",
      })
    ).rejects.toThrow("만료된 공유 플랜입니다.");

    spyWhere.mockRestore();
  });

  it("4. 투표 50건 상한 거부: 플랜당 최대 50건 한도를 초과하면 에러를 발생시킨다", async () => {
    const validDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7); // 7일 후 만료
    const mockPlanDoc = {
      id: "doc-active",
      data: () => ({
        token: "tok-max",
        expiresAt: validDate,
      }),
      ref: {
        collection: () => ({
          count: () => ({ get: async () => ({ data: () => ({ count: 50 }) }) }), // 이미 50건
        }),
      },
    };

    const spyWhere = vi.spyOn(firestore, "collection").mockReturnValue({
      where: () => ({
        limit: () => ({
          get: async () => ({
            empty: false,
            docs: [mockPlanDoc],
          }),
        }),
      }),
    } as any);

    await expect(
      addSharedPlanVote({
        token: "tok-max",
        deviceId: "dev-new",
        productId: "p1",
        type: "like",
        comment: "51번째 의견 시도",
      })
    ).rejects.toThrow("한도(최대 50건)를 초과했습니다");

    spyWhere.mockRestore();
  });
});
