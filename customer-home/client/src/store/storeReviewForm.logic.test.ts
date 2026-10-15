import { describe, it, expect } from "vitest";
import { reviewFormErrors, canWriteReview } from "./storeReviewForm.logic";

describe("storeReviewForm.logic", () => {
  describe("canWriteReview", () => {
    it("카테고리가 없거나 일반 카테고리면 true", () => {
      expect(canWriteReview()).toBe(true);
      expect(canWriteReview("정수기")).toBe(true);
      expect(canWriteReview("공기청정기")).toBe(true);
      expect(canWriteReview("안마의자")).toBe(true);
    });

    it("안마베드 또는 massage-bed 면 false", () => {
      expect(canWriteReview("안마베드")).toBe(false);
    });
  });

  describe("reviewFormErrors", () => {
    it("모든 필드가 유효하면 빈 에러 배열", () => {
      const errors = reviewFormErrors({
        rating: 5,
        authorName: "홍길동",
        body: "물 맛이 정말 좋고 설치도 친절하게 잘 해주셨습니다.",
        consent: true,
      });
      expect(errors).toEqual([]);
    });

    it("별점 없음·이름 없음·본문 20자 미만·동의 없음 검출", () => {
      const errors = reviewFormErrors({
        rating: 0,
        authorName: "   ",
        body: "너무 짧음",
        consent: false,
      });
      expect(errors).toContain("reviewRatingRequired");
      expect(errors).toContain("reviewAuthorRequired");
      expect(errors).toContain("reviewBodyMinLength");
      expect(errors).toContain("reviewConsentRequired");
    });

    it("본문 1000자 초과 검출", () => {
      const longBody = "가".repeat(1001);
      const errors = reviewFormErrors({
        rating: 4,
        authorName: "김철수",
        body: longBody,
        consent: true,
      });
      expect(errors).toEqual(["reviewBodyMaxLength"]);
    });
  });
});
