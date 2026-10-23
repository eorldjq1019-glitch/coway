import { describe, it, expect } from "vitest";
import { partnerStageOf, type PartnerStage } from "./leadFilterUtils";

describe("leadFilterUtils.stage tests (PL-PLD1 단계 판정 갱신)", () => {
  it("1. 승인(approved) → 항상 approved (승인 완료 우선)", () => {
    // approved + 보류
    expect(
      partnerStageOf({
        partnerApprovalStatus: "approved",
        status: "contacted",
        resultType: "보류",
      })
    ).toBe("approved");

    // approved + 관심 없음
    expect(
      partnerStageOf({
        partnerApprovalStatus: "approved",
        resultType: "관심 없음",
      })
    ).toBe("approved");
  });

  it("2. 거절 조건 및 resultType 보류/관심 없음 → rejected (보류·탈락)", () => {
    // 거절 승인상태
    expect(
      partnerStageOf({
        partnerApprovalStatus: "rejected",
        status: "new",
      })
    ).toBe("rejected");

    // 상태 취소/거절
    expect(partnerStageOf({ status: "cancelled" })).toBe("rejected");
    expect(partnerStageOf({ status: "rejected" })).toBe("rejected");
    expect(partnerStageOf({ status: "closed", partnerApprovalStatus: "pending" })).toBe("rejected");

    // resultType '보류' 또는 '관심 없음'
    expect(partnerStageOf({ status: "new", resultType: "보류" })).toBe("rejected");
    expect(partnerStageOf({ status: "qualified", resultType: "관심 없음" })).toBe("rejected");
  });

  it("3. 나머지 지원자 → new (지원 중)", () => {
    // 신규 지원
    expect(partnerStageOf({ status: "new", partnerApprovalStatus: "pending" })).toBe("new");
    expect(partnerStageOf({ status: "new" })).toBe("new");
    expect(partnerStageOf({ status: "agent_pending_confirmation" })).toBe("new");

    // 면접·상담 진행 중 (contacted, qualified, scheduled)
    expect(partnerStageOf({ status: "contacted", partnerApprovalStatus: "pending" })).toBe("new");
    expect(partnerStageOf({ status: "qualified", partnerApprovalStatus: "pending" })).toBe("new");
    expect(partnerStageOf({ status: "scheduled", partnerApprovalStatus: "pending" })).toBe("new");

    // resultType null, undefined, 목록 밖 문자열
    expect(partnerStageOf({ status: "contacted", resultType: null })).toBe("new");
    expect(partnerStageOf({ status: "contacted", resultType: "상담 예정" })).toBe("new");
    expect(partnerStageOf({ status: "qualified", resultType: "관심 있음" })).toBe("new");
    expect(partnerStageOf({ status: "qualified", resultType: "전환 완료" })).toBe("new");
    expect(partnerStageOf({ status: "qualified", resultType: "알수없는결과" })).toBe("new");
  });
});
