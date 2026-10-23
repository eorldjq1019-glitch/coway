// @vitest-environment jsdom
import React from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { PartnerLeadFilterChips } from "./PartnerLeadFilterChips";

describe("PartnerLeadFilterChips tests", () => {
  afterEach(() => {
    cleanup();
  });

  const staffList = [
    { openId: "agent-1", id: "u-1", name: "김상담" },
    { openId: "agent-2", id: "u-2", name: "이상담" },
  ];

  it("1. 담당자·우선순위·결과 select 3개 렌더링 및 변경 이벤트 확인", () => {
    const handleAssigneeChange = vi.fn();
    const handlePriorityChange = vi.fn();
    const handleResultTypeChange = vi.fn();
    const handleReset = vi.fn();

    render(
      <PartnerLeadFilterChips
        staffList={staffList}
        assigneeFilter="all"
        onAssigneeChange={handleAssigneeChange}
        priorityFilter="all"
        onPriorityChange={handlePriorityChange}
        resultTypeFilter="all"
        onResultTypeChange={handleResultTypeChange}
        query=""
        onQueryChange={vi.fn()}
        sortOrder="latest"
        onSortOrderChange={vi.fn()}
        onReset={handleReset}
        isFiltered={false}
      />
    );

    // 담당자 select
    const assigneeSelect = screen.getByLabelText("담당자 필터");
    expect(assigneeSelect).toBeDefined();
    fireEvent.change(assigneeSelect, { target: { value: "agent-1" } });
    expect(handleAssigneeChange).toHaveBeenCalledWith("agent-1");

    // 우선순위 select
    const prioritySelect = screen.getByLabelText("우선순위 필터");
    expect(prioritySelect).toBeDefined();
    fireEvent.change(prioritySelect, { target: { value: "urgent" } });
    expect(handlePriorityChange).toHaveBeenCalledWith("urgent");

    // 상담 결과 select
    const resultSelect = screen.getByLabelText("지원 진행 결과 필터");
    expect(resultSelect).toBeDefined();
    fireEvent.change(resultSelect, { target: { value: "보류" } });
    expect(handleResultTypeChange).toHaveBeenCalledWith("보류");

    // isFiltered = false 일 때 초기화 버튼 없음
    expect(screen.queryByText("필터 초기화")).toBeNull();
  });

  it("2. isFiltered=true 일 때 필터 초기화 버튼 표시 및 클릭 이벤트", () => {
    const handleReset = vi.fn();

    render(
      <PartnerLeadFilterChips
        staffList={staffList}
        assigneeFilter="agent-1"
        onAssigneeChange={vi.fn()}
        priorityFilter="all"
        onPriorityChange={vi.fn()}
        resultTypeFilter="all"
        onResultTypeChange={vi.fn()}
        query=""
        onQueryChange={vi.fn()}
        sortOrder="latest"
        onSortOrderChange={vi.fn()}
        onReset={handleReset}
        isFiltered={true}
      />
    );

    const resetBtn = screen.getByText("필터 초기화");
    expect(resetBtn).toBeDefined();
    fireEvent.click(resetBtn);
    expect(handleReset).toHaveBeenCalledTimes(1);
  });
});
