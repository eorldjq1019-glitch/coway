import { describe, expect, it } from "vitest";
import { partnerStageOf } from "./leadFilterUtils";

describe("leadFilterUtils.stage tests (RD3 단계 판정)", () => {
  it("거절(승인상태 rejected) → rejected (접수 아님)", () => {
    // 신규(status: 'new') 상태더라도 partnerApprovalStatus 가 rejected 이면 절대 '접수'가 아니라 '거절'이어야 함
    const lead = {
      status: "new",
      partnerApprovalStatus: "rejected",
    };
    expect(partnerStageOf(lead)).toBe("rejected");
  });

  it("승인(승인상태 approved) → approved", () => {
    const lead = {
      status: "contacted",
      partnerApprovalStatus: "approved",
    };
    expect(partnerStageOf(lead)).toBe("approved");
  });

  it("contacted / qualified → interview (면접·상담)", () => {
    expect(partnerStageOf({ status: "contacted", partnerApprovalStatus: "pending" })).toBe("interview");
    expect(partnerStageOf({ status: "qualified", partnerApprovalStatus: "pending" })).toBe("interview");
    expect(partnerStageOf({ status: "scheduled", partnerApprovalStatus: "pending" })).toBe("interview");
  });

  it("새 지원 → new (접수)", () => {
    expect(partnerStageOf({ status: "new", partnerApprovalStatus: "pending" })).toBe("new");
    expect(partnerStageOf({ status: "new" })).toBe("new");
    expect(partnerStageOf({ status: "agent_pending_confirmation" })).toBe("new");
  });

  it("상담 취소(cancelled) 및 거절 상태값 → rejected", () => {
    expect(partnerStageOf({ status: "cancelled", partnerApprovalStatus: "pending" })).toBe("rejected");
    expect(partnerStageOf({ status: "rejected", partnerApprovalStatus: "pending" })).toBe("rejected");
    expect(partnerStageOf({ status: "closed", partnerApprovalStatus: "pending" })).toBe("rejected");
  });
});
