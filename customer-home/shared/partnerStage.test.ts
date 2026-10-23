import { describe, it, expect } from "vitest";
import {
  partnerStageOf,
  PARTNER_STAGE_LABELS,
  type PartnerStage,
} from "./partnerStage";

describe("shared/partnerStage", () => {
  it("승인+보류 -> approved", () => {
    expect(
      partnerStageOf({
        partnerApprovalStatus: "approved",
        status: "contacted",
        resultType: "보류",
      })
    ).toBe("approved");

    expect(
      partnerStageOf({
        partnerApprovalStatus: "approved",
        resultType: "관심 없음",
      })
    ).toBe("approved");
  });

  it("closed+미승인 -> rejected", () => {
    expect(
      partnerStageOf({
        status: "closed",
        partnerApprovalStatus: "pending",
      })
    ).toBe("rejected");

    expect(
      partnerStageOf({
        status: "closed",
        partnerApprovalStatus: null,
      })
    ).toBe("rejected");

    expect(
      partnerStageOf({
        status: "closed",
      })
    ).toBe("rejected");
  });

  it("결과 null -> applying", () => {
    expect(
      partnerStageOf({
        status: "contacted",
        resultType: null,
      })
    ).toBe("applying");

    expect(
      partnerStageOf({
        status: "new",
        partnerApprovalStatus: "pending",
        resultType: null,
      })
    ).toBe("applying");
  });

  it("목록 밖 문자열 -> applying", () => {
    expect(
      partnerStageOf({
        status: "qualified",
        resultType: "알수없는결과",
      })
    ).toBe("applying");

    expect(
      partnerStageOf({
        status: "unknown_status",
        resultType: "unknown_result",
      })
    ).toBe("applying");
  });

  it("PARTNER_STAGE_LABELS 라벨 매핑 확인", () => {
    expect(PARTNER_STAGE_LABELS.applying).toBe("지원 중");
    expect(PARTNER_STAGE_LABELS.approved).toBe("승인 완료");
    expect(PARTNER_STAGE_LABELS.rejected).toBe("보류·탈락");
  });
});
