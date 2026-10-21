import { describe, it, expect } from "vitest";
import { canChangeAssignee } from "./assignPermission.js";

describe("AS2 canChangeAssignee 순수 함수 검증", () => {
  describe("상담원(agent)", () => {
    it("같은 값 유지(기존 배정자와 동일) → true", () => {
      expect(
        canChangeAssignee({
          actorRole: "agent",
          actorId: "agent-1",
          currentAssigneeId: "agent-1",
          nextAssigneeId: "agent-1",
        })
      ).toBe(true);
    });

    it("같은 값 유지(둘 다 null/미배정) → true", () => {
      expect(
        canChangeAssignee({
          actorRole: "agent",
          actorId: "agent-1",
          currentAssigneeId: null,
          nextAssigneeId: null,
        })
      ).toBe(true);
      expect(
        canChangeAssignee({
          actorRole: "agent",
          actorId: "agent-1",
          currentAssigneeId: undefined,
          nextAssigneeId: null,
        })
      ).toBe(true);
    });

    it("남에게 지정(agent-1 -> agent-2) → false", () => {
      expect(
        canChangeAssignee({
          actorRole: "agent",
          actorId: "agent-1",
          currentAssigneeId: "agent-1",
          nextAssigneeId: "agent-2",
        })
      ).toBe(false);
    });

    it("자기 건 해제(agent-1 -> null) → false", () => {
      expect(
        canChangeAssignee({
          actorRole: "agent",
          actorId: "agent-1",
          currentAssigneeId: "agent-1",
          nextAssigneeId: null,
        })
      ).toBe(false);
    });

    it("남의 건 가져오기(agent-2 -> agent-1) → false", () => {
      expect(
        canChangeAssignee({
          actorRole: "agent",
          actorId: "agent-1",
          currentAssigneeId: "agent-2",
          nextAssigneeId: "agent-1",
        })
      ).toBe(false);
    });

    it("미배정 건 직접 가져오기(null -> agent-1) → false ('내가 받기' 별도 절차 사용)", () => {
      expect(
        canChangeAssignee({
          actorRole: "agent",
          actorId: "agent-1",
          currentAssigneeId: null,
          nextAssigneeId: "agent-1",
        })
      ).toBe(false);
    });
  });

  describe("팀장(manager) 이상 권한", () => {
    it("팀장(manager): 변경, 지정, 해제 모두 true", () => {
      expect(
        canChangeAssignee({
          actorRole: "manager",
          actorId: "mgr-1",
          currentAssigneeId: "agent-1",
          nextAssigneeId: "agent-2",
        })
      ).toBe(true);
      expect(
        canChangeAssignee({
          actorRole: "manager",
          actorId: "mgr-1",
          currentAssigneeId: "agent-1",
          nextAssigneeId: null,
        })
      ).toBe(true);
      expect(
        canChangeAssignee({
          actorRole: "manager",
          actorId: "mgr-1",
          currentAssigneeId: null,
          nextAssigneeId: "agent-1",
        })
      ).toBe(true);
    });

    it("지점장(branch_manager) → true", () => {
      expect(
        canChangeAssignee({
          actorRole: "branch_manager",
          actorId: "bm-1",
          currentAssigneeId: "agent-1",
          nextAssigneeId: "agent-2",
        })
      ).toBe(true);
    });

    it("대표(president) → true", () => {
      expect(
        canChangeAssignee({
          actorRole: "president",
          actorId: "pres-1",
          currentAssigneeId: "agent-1",
          nextAssigneeId: "agent-2",
        })
      ).toBe(true);
    });

    it("개발자(developer alias) → true", () => {
      expect(
        canChangeAssignee({
          actorRole: "developer",
          actorId: "dev-1",
          currentAssigneeId: "agent-1",
          nextAssigneeId: "agent-2",
        })
      ).toBe(true);
    });

    it("슈퍼어드민(super_admin) → true", () => {
      expect(
        canChangeAssignee({
          actorRole: "super_admin",
          actorId: "sa-1",
          currentAssigneeId: "agent-1",
          nextAssigneeId: "agent-2",
        })
      ).toBe(true);
    });
  });

  describe("권한 없음(pending / rejected / null)", () => {
    it("pending/rejected 변경 시도 → false, 같은 값 유지 → true", () => {
      expect(
        canChangeAssignee({
          actorRole: "pending",
          currentAssigneeId: "agent-1",
          nextAssigneeId: "agent-2",
        })
      ).toBe(false);
      expect(
        canChangeAssignee({
          actorRole: "pending",
          currentAssigneeId: "agent-1",
          nextAssigneeId: "agent-1",
        })
      ).toBe(true);
    });
  });
});
