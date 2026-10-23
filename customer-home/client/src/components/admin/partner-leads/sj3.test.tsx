// @vitest-environment jsdom
import React from "react";
import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { PartnerLeadRow, type PartnerLeadItem } from "./PartnerLeadRow";
import { PartnerLeadFilterChips } from "./PartnerLeadFilterChips";
import { PARTNER_RESULT_LABELS } from "./partnerLeadTexts";
import { PartnerLeadHistory } from "./PartnerLeadHistory";
import { PartnerLeadControlsSection } from "./PartnerLeadDetailSections";

const mockLead: PartnerLeadItem = {
  id: "lead-1",
  name: "김철수",
  phone: "010-1234-5678",
  status: "new",
  priority: "high",
  resultType: null,
  preferredTime: "저녁",
  preferredTimeSlot: "18:00~19:00",
  preferredContactMethod: "전화",
  partnerApprovalStatus: "pending",
  noResponseCount: 0,
  createdAt: new Date().toISOString(),
  duplicateCount: 1,
};

describe("PL-SJ3 지원자 기준 문구 검증", () => {
  afterEach(() => {
    cleanup();
  });

  it("Row 에 골든 배지 없음 · 결과 미지정 시 '진행 미정'", () => {
    const { container } = render(
      <PartnerLeadRow
        lead={mockLead}
        isSelected={false}
        onSelect={vi.fn()}
        onStatusChange={vi.fn()}
      />
    );

    // 골든 배지 클래스나 텍스트가 없어야 함
    expect(container.querySelector(".lead-golden-badge")).toBeNull();
    expect(screen.queryByText(/골든/)).toBeNull();

    // 결과 표시: 미정일 때 "진행 미정"
    expect(screen.getByText("진행 미정")).toBeDefined();
  });

  it("FilterChips 라벨 '지원 진행 결과 필터'", () => {
    render(
      <PartnerLeadFilterChips
        staffList={[]}
        assigneeFilter="all"
        onAssigneeChange={vi.fn()}
        priorityFilter="all"
        onPriorityChange={vi.fn()}
        resultTypeFilter="all"
        onResultTypeChange={vi.fn()}
        query=""
        onQueryChange={vi.fn()}
        sortOrder="latest"
        onSortOrderChange={vi.fn()}
        onReset={vi.fn()}
        isFiltered={false}
      />
    );

    const resultSelect = screen.getByLabelText("지원 진행 결과 필터");
    expect(resultSelect).toBeDefined();
    expect(screen.getByText("진행 결과: 전체")).toBeDefined();
    expect(screen.getByText("진행 미정")).toBeDefined();
  });

  it("결과 선택지 option 글자 '지원 의사 없음' 이고 value '관심 없음'", () => {
    expect(PARTNER_RESULT_LABELS["관심 없음"]).toBe("지원 의사 없음");
    expect(PARTNER_RESULT_LABELS["상담 예정"]).toBe("면접·상담 예정");
    expect(PARTNER_RESULT_LABELS["관심 있음"]).toBe("지원 의사 있음");
    expect(PARTNER_RESULT_LABELS["보류"]).toBe("보류");
    expect(PARTNER_RESULT_LABELS["전환 완료"]).toBe("활동 시작");

    render(
      <PartnerLeadControlsSection
        lead={mockLead}
        staffList={[]}
        onUpdateLead={vi.fn()}
      />
    );

    const option = screen.getByRole("option", { name: "지원 의사 없음" }) as HTMLOptionElement;
    expect(option).toBeDefined();
    expect(option.value).toBe("관심 없음");
  });

  it("이력 제목 '지원·변경 이력'", () => {
    render(<PartnerLeadHistory notes={[]} events={[]} />);
    expect(screen.getByText(/지원·변경 이력/)).toBeDefined();
  });
});
