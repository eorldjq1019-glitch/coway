import { describe, it, expect } from "vitest";
import { canTransition, ALLOWED_STATUS_TRANSITIONS, ALLOWED_STAGE_TRANSITIONS } from "../shared/consultationTransitions.js";

describe("COWAY-FIX-A2 (5) 상태 기계 (consultationTransitions.ts)", () => {
  describe("1. canTransition 규칙 검증", () => {
    it("동일 상태 전이는 항상 허용(멱등)된다", () => {
      expect(canTransition("new", "new")).toBe(true);
      expect(canTransition("scheduled", "scheduled")).toBe(true);
      expect(canTransition("completed", "completed")).toBe(true);
      expect(canTransition("cancelled", "cancelled")).toBe(true);
    });

    it("완료(completed/installed/won) 상태에서 신규/진행 단계로의 역행을 차단한다", () => {
      expect(canTransition("completed", "new")).toBe(false);
      expect(canTransition("completed", "scheduled")).toBe(false);
      expect(canTransition("completed", "contacted")).toBe(false);
      expect(canTransition("installed", "new")).toBe(false);
      expect(canTransition("won", "new")).toBe(false);
    });

    it("취소(cancelled/lost) 상태에서 예약, 배정, 신규 전이를 차단한다", () => {
      expect(canTransition("cancelled", "scheduled")).toBe(false);
      expect(canTransition("cancelled", "new")).toBe(false);
      expect(canTransition("cancelled", "contacted")).toBe(false);
      expect(canTransition("cancelled", "consulting")).toBe(false);
      expect(canTransition("lost", "new")).toBe(true);
    });

    it("정상적인 순방향 상태 전이는 허용된다", () => {
      expect(canTransition("new", "contacted")).toBe(true);
      expect(canTransition("new", "scheduled")).toBe(true);
      expect(canTransition("contacted", "completed")).toBe(true);
      expect(canTransition("scheduled", "cancelled")).toBe(true);
      expect(canTransition("new", "consulting")).toBe(true);
      expect(canTransition("consulting", "quote_sent")).toBe(true);
    });
  });

  describe("2. 상태 전이 사전 매트릭스 무결성 검증", () => {
    it("완료 및 취소 상태는 후속 전이 허용 목록이 비어있어야 한다", () => {
      expect(ALLOWED_STATUS_TRANSITIONS.completed).toHaveLength(0);
      expect(ALLOWED_STATUS_TRANSITIONS.cancelled).toHaveLength(0);
      expect(ALLOWED_STAGE_TRANSITIONS.lost).toEqual(["new", "consulting"]);
    });

    it("신규 상태는 취소 및 본사접수 전이가 가능하다", () => {
      expect(ALLOWED_STATUS_TRANSITIONS.new).toContain("cancelled");
      expect(ALLOWED_STATUS_TRANSITIONS.new).toContain("submitted-to-hq");
    });

    it("agent_pending_confirmation 상태는 만료(expired)만 허용되고 일반 확정(confirmed)은 거부된다", () => {
      expect(ALLOWED_STATUS_TRANSITIONS.agent_pending_confirmation).toEqual(["expired"]);
      expect(canTransition("agent_pending_confirmation", "confirmed")).toBe(false);
      expect(canTransition("agent_pending_confirmation", "expired")).toBe(true);
    });
  });
});
