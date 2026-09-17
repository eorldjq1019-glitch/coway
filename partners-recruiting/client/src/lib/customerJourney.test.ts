import { describe, expect, it } from "vitest";
import { getAssigneeGuide, getCustomerJourney } from "./customerJourney";

describe("customer journey guidance", () => {
  it("gives a clear immediate next action for a new consultation", () => {
    expect(getCustomerJourney("new")).toMatchObject({ index: 0, label: "접수 완료" });
  });

  it("moves a qualified customer into the preparation stage", () => {
    expect(getCustomerJourney("qualified")).toMatchObject({ index: 2, label: "활동 준비 중" });
  });

  it("explains whether a specific agent or the operations team will follow up", () => {
    expect(getAssigneeGuide("김세컨드")).toContain("김세컨드 담당자");
    expect(getAssigneeGuide(null)).toContain("운영팀");
  });
});
