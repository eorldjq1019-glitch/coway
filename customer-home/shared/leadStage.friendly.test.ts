import { describe, it, expect } from "vitest";
import { InvalidStateTransitionError, LEAD_STAGE_LABELS, assertTransition } from "./leadStage";

describe("leadStage friendly error messages", () => {
  it("generates friendly error message for won -> lost transition", () => {
    const err = new InvalidStateTransitionError("won", "lost");
    expect(err).toBeInstanceOf(InvalidStateTransitionError);
    expect(err.from).toBe("won");
    expect(err.to).toBe("lost");

    // won->lost 문구에 '계약 완료'·'실패' 포함
    expect(err.message).toContain("계약 완료");
    expect(err.message).toContain("실패");
    expect(err.message).toContain("상담 상태를 '계약 완료'에서 '실패'(으)로 바꿀 수 없습니다.");
    expect(err.message).toContain("계약 완료·종료된 상담은 되돌릴 수 없어요 — 정정이 필요하면 팀장에게 요청해 주세요.");

    // '[' 와 영어 단계 코드(won·lost) 미포함
    expect(err.message).not.toContain("[");
    expect(err.message).not.toContain("won");
    expect(err.message).not.toContain("lost");
  });

  it("generates guidance for non-terminal stage transition failure", () => {
    const err = new InvalidStateTransitionError("new", "won");
    expect(err.from).toBe("new");
    expect(err.to).toBe("won");

    expect(err.message).toContain("상담 상태를 '신규 접수'에서 '계약 완료'(으)로 바꿀 수 없습니다.");
    expect(err.message).toContain("지금 단계에서 바로 갈 수 없는 상태예요. 다음 단계를 먼저 진행해 주세요.");
    expect(err.message).not.toContain("[");
    expect(err.message).not.toContain("new");
    expect(err.message).not.toContain("won");
  });

  it("throws friendly InvalidStateTransitionError on illegal assertTransition", () => {
    expect(() => assertTransition("installed", "consulting")).toThrowError(
      InvalidStateTransitionError
    );
    try {
      assertTransition("installed", "consulting");
    } catch (e: any) {
      expect(e).toBeInstanceOf(InvalidStateTransitionError);
      expect(e.message).toContain("설치 완료");
      expect(e.message).toContain("상담 진행");
      expect(e.message).not.toContain("[");
    }
  });

  it("has labels defined for all lead stages", () => {
    expect(LEAD_STAGE_LABELS.won).toBe("계약 완료");
    expect(LEAD_STAGE_LABELS.lost).toBe("실패");
  });
});
