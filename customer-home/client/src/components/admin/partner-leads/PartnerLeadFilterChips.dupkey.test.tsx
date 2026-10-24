// @vitest-environment jsdom
import React from "react";
import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { PartnerLeadFilterChips } from "./PartnerLeadFilterChips";

describe("PartnerLeadFilterChips duplicate openId key tests", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("문서 id 는 다르고 openId 가 동일한 두 직원이 있을 때 중복 key 콘솔 경고가 없어야 하고 두 option 모두 렌더링된다", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const staffList = [
      { id: "docA", openId: "same", name: "직원A" },
      { id: "same", openId: "same", name: "직원B" },
    ];

    render(
      <PartnerLeadFilterChips
        staffList={staffList}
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

    const sameKeyCalls = errorSpy.mock.calls.filter((call) =>
      call.some((arg) => typeof arg === "string" && arg.includes("same key"))
    );
    expect(sameKeyCalls.length).toBe(0);

    const options = screen.getAllByRole("option");
    const staffOptions = options.filter(
      (opt) => opt.textContent === "직원A" || opt.textContent === "직원B"
    );
    expect(staffOptions.length).toBe(2);
  });
});
