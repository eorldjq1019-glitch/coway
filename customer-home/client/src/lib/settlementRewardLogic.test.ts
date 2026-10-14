import { describe, it, expect } from "vitest";
import {
  recentMonths,
  canTogglePaid,
  canConfirmRow,
  isReasonValid,
  formatCounts,
} from "./settlementRewardLogic";

describe("settlementRewardLogic", () => {
  describe("recentMonths", () => {
    it("2026-10-15 KST 기준 최근 6개월 반환 (최신순)", () => {
      // 2026-10-15 00:00 KST = 2026-10-14 15:00 UTC
      const date = new Date("2026-10-14T15:00:00Z");
      const months = recentMonths(date, 6);
      expect(months).toEqual([
        "2026-10",
        "2026-09",
        "2026-08",
        "2026-07",
        "2026-06",
        "2026-05",
      ]);
    });

    it("2026-01-05 기준 앞이 2026-01, 둘째가 2025-12 (연도 변경)", () => {
      const date = new Date("2026-01-05T00:00:00Z");
      const months = recentMonths(date, 3);
      expect(months[0]).toBe("2026-01");
      expect(months[1]).toBe("2025-12");
      expect(months[2]).toBe("2025-11");
    });

    it("UTC 2026-10-31T16:00Z (KST 11-01 01:00) 기준 첫 달이 2026-11", () => {
      const date = new Date("2026-10-31T16:00:00Z");
      const months = recentMonths(date, 3);
      expect(months[0]).toBe("2026-11");
      expect(months[1]).toBe("2026-10");
      expect(months[2]).toBe("2026-09");
    });
  });

  describe("canTogglePaid", () => {
    it("대표(president) + 달 confirmed + 행 confirmed 이면 true", () => {
      expect(canTogglePaid("president", "confirmed", "confirmed")).toBe(true);
    });

    it("대표(super_admin) + 달 paid + 행 paid 이면 true", () => {
      expect(canTogglePaid("super_admin", "paid", "paid")).toBe(true);
    });

    it("manager(팀장)는 권한 부족으로 false", () => {
      expect(canTogglePaid("manager", "confirmed", "confirmed")).toBe(false);
    });

    it("달이 closed(미확정) 상태이면 false", () => {
      expect(canTogglePaid("president", "closed", "confirmed")).toBe(false);
    });

    it("행이 approved(미확정) 상태이면 false", () => {
      expect(canTogglePaid("president", "confirmed", "approved")).toBe(false);
    });
  });

  describe("canConfirmRow (4건)", () => {
    it("1. 달 closed + 행 approved -> true", () => {
      expect(canConfirmRow("closed", "approved")).toBe(true);
    });

    it("2. 달 open + 행 approved -> false", () => {
      expect(canConfirmRow("open", "approved")).toBe(false);
    });

    it("3. 달 closed + 행 confirmed -> false", () => {
      expect(canConfirmRow("closed", "confirmed")).toBe(false);
    });

    it("4. 달 paid + 행 approved -> false", () => {
      expect(canConfirmRow("paid", "approved")).toBe(false);
    });
  });

  describe("isReasonValid", () => {
    it("null 또는 undefined 또는 빈 문자열은 false", () => {
      expect(isReasonValid(null)).toBe(false);
      expect(isReasonValid(undefined)).toBe(false);
      expect(isReasonValid("")).toBe(false);
      expect(isReasonValid("   ")).toBe(false);
    });

    it("1글자는 false", () => {
      expect(isReasonValid("a")).toBe(false);
      expect(isReasonValid(" a ")).toBe(false);
    });

    it("2자 이상 200자 이하는 true", () => {
      expect(isReasonValid("확인")).toBe(true);
      expect(isReasonValid(" a b ")).toBe(true);
      expect(isReasonValid("가".repeat(200))).toBe(true);
    });

    it("201자 이상은 false", () => {
      expect(isReasonValid("가".repeat(201))).toBe(false);
    });
  });

  describe("formatCounts", () => {
    it("정상 숫자 반환", () => {
      expect(formatCounts(3, 5)).toEqual({ contracts: 3, referrals: 5 });
    });

    it("null/undefined는 0으로 fallback", () => {
      expect(formatCounts(null, undefined)).toEqual({ contracts: 0, referrals: 0 });
    });
  });
});
