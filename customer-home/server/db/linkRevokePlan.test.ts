import { describe, it, expect } from "vitest";
import {
  planConsultationLinkRevoke,
  planPartnerTokenRevoke,
  parseRevokeArgs,
  decideRevokeExitCode,
} from "./linkRevokePlan.js";

describe("linkRevokePlan — 기존 링크 일괄 차단 계획 및 인자 파싱", () => {
  describe("planConsultationLinkRevoke", () => {
    it("평문 토큰/URL 칸만 fieldsToDelete에 포함되고 enc:v1: 및 Hash 칸은 유저 데이터로 유지됨", () => {
      const data = {
        portalToken: "plain-portal-token-value-12345",
        confirmationToken: "enc:v1:encrypted-token-value-67890",
        completionToken: "plain-completion-token",
        portalTokenHash: "hash-value-12345",
        otherField: "hello",
      };

      const plan = planConsultationLinkRevoke(data);
      expect(plan.skip).toBe(false);
      expect(plan.fieldsToDelete).toEqual(["portalToken", "completionToken"]);
      expect(plan.fieldsToDelete).not.toContain("confirmationToken");
      expect(plan.fieldsToDelete).not.toContain("portalTokenHash");
    });

    it("지울 평문 칸이 모두 없으면 skip: true 반환", () => {
      const data = {
        portalToken: "enc:v1:encrypted-value",
        portalTokenHash: "some-hash",
        customerName: "홍길동",
      };

      const plan = planConsultationLinkRevoke(data);
      expect(plan.skip).toBe(true);
      expect(plan.fieldsToDelete).toEqual([]);
    });
  });

  describe("planPartnerTokenRevoke", () => {
    it("revokedAt이 없는 파트너 토큰은 revokedAt: now 업데이트 생성", () => {
      const data = { partnerId: "p-1", exp: 123456789 };
      const now = "2026-10-11T00:00:00.000Z";
      const plan = planPartnerTokenRevoke(data, now);
      expect(plan.skip).toBe(false);
      expect(plan.update).toEqual({ revokedAt: now });
    });

    it("이미 revokedAt이 존재하는 토큰은 skip: true", () => {
      const data = { partnerId: "p-1", revokedAt: "2026-10-10T00:00:00.000Z" };
      const plan = planPartnerTokenRevoke(data, "2026-10-11T00:00:00.000Z");
      expect(plan.skip).toBe(true);
      expect(plan.update).toBeNull();
    });
  });

  describe("parseRevokeArgs", () => {
    it("--target 미지정 시 에러 발생", () => {
      expect(() => parseRevokeArgs(["node", "script.ts"])).toThrow(/--target is required/);
    });

    it("잘못된 --target 값 지정 시 에러 발생", () => {
      expect(() => parseRevokeArgs(["node", "script.ts", "--target", "invalidTarget"])).toThrow(/Invalid --target value/);
    });

    it("--apply 단독 사용 시 --project 없으면 에러 발생", () => {
      expect(() => parseRevokeArgs(["node", "script.ts", "--target", "consultations", "--apply"])).toThrow(/--apply requires --project/);
    });

    it("--limit 0 지정 시 에러 발생", () => {
      expect(() => parseRevokeArgs(["node", "script.ts", "--target", "consultations", "--limit", "0"])).toThrow(/--limit must be a positive integer/);
    });

    it("올바른 인자 파싱 성공 (dry-run 기본)", () => {
      const res = parseRevokeArgs(["node", "script.ts", "--target", "partnerTokens", "--limit", "50"]);
      expect(res.mode).toBe("dry-run");
      expect(res.target).toBe("partnerTokens");
      expect(res.limit).toBe(50);
    });

    it("올바른 인자 파싱 성공 (apply 모드)", () => {
      const res = parseRevokeArgs(["node", "script.ts", "--target", "all", "--apply", "--project", "coway-2026"]);
      expect(res.mode).toBe("apply");
      expect(res.target).toBe("all");
      expect(res.project).toBe("coway-2026");
    });
  });

  describe("decideRevokeExitCode", () => {
    it("dry-run 모드는 잔여/오류 있어도 0 반환", () => {
      expect(decideRevokeExitCode({ errors: 1, remainingAfter: 5 }, "dry-run")).toBe(0);
    });

    it("apply 모드에서 errors > 0 또는 remainingAfter > 0 이면 1 반환", () => {
      expect(decideRevokeExitCode({ errors: 1 }, "apply")).toBe(1);
      expect(decideRevokeExitCode({ remainingAfter: 1 }, "apply")).toBe(1);
      expect(decideRevokeExitCode({ errors: 0, conflicts: 0, remainingAfter: 0 }, "apply")).toBe(0);
    });
  });
});
