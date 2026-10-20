// @vitest-environment jsdom
import React from "react";
import { render, screen, fireEvent, renderHook, act, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { PartnerPipelineTabs, type PartnerStageCounts } from "./PartnerPipelineTabs";
import { usePartnerLeadFilters } from "./usePartnerLeadFilters";
import { PARTNER_LEAD_TEXTS } from "./partnerLeadTexts";

describe("PartnerPipelineTabs tests (RD3 단계 탭 UI 및 필터 연동)", () => {
  afterEach(() => {
    cleanup();
  });

  const dummyCounts: PartnerStageCounts = {
    all: 10,
    new: 4,
    interview: 3,
    approved: 2,
    rejected: 1,
  };

  it("1. 탭 5종 렌더링 및 개수 숫자 정확성 검증", () => {
    render(
      <PartnerPipelineTabs
        activeTab="all"
        onTabChange={vi.fn()}
        counts={dummyCounts}
      />
    );

    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(5);

    expect(screen.getByText(PARTNER_LEAD_TEXTS.tabAll)).toBeDefined();
    expect(screen.getByText("(10)")).toBeDefined();

    expect(screen.getByText(PARTNER_LEAD_TEXTS.tabNew)).toBeDefined();
    expect(screen.getByText("(4)")).toBeDefined();

    expect(screen.getByText(PARTNER_LEAD_TEXTS.tabInterview)).toBeDefined();
    expect(screen.getByText("(3)")).toBeDefined();

    expect(screen.getByText(PARTNER_LEAD_TEXTS.tabApproved)).toBeDefined();
    expect(screen.getByText("(2)")).toBeDefined();

    expect(screen.getByText(PARTNER_LEAD_TEXTS.tabRejected)).toBeDefined();
    expect(screen.getByText("(1)")).toBeDefined();
  });

  it("2. 탭 클릭 시 onTabChange 호출 및 선택된 탭 키 전달", () => {
    const handleTabChange = vi.fn();
    render(
      <PartnerPipelineTabs
        activeTab="all"
        onTabChange={handleTabChange}
        counts={dummyCounts}
      />
    );

    const interviewTab = screen.getByText(PARTNER_LEAD_TEXTS.tabInterview).closest("button");
    expect(interviewTab).not.toBeNull();
    if (interviewTab) {
      fireEvent.click(interviewTab);
      expect(handleTabChange).toHaveBeenCalledWith("interview");
    }

    const rejectedTab = screen.getByText(PARTNER_LEAD_TEXTS.tabRejected).closest("button");
    expect(rejectedTab).not.toBeNull();
    if (rejectedTab) {
      fireEvent.click(rejectedTab);
      expect(handleTabChange).toHaveBeenCalledWith("rejected");
    }
  });

  it("3. 활성 탭에 aria-selected='true', 비활성 탭에 'false' 적용", () => {
    render(
      <PartnerPipelineTabs
        activeTab="approved"
        onTabChange={vi.fn()}
        counts={dummyCounts}
      />
    );

    const approvedTab = screen.getByText(PARTNER_LEAD_TEXTS.tabApproved).closest("button");
    const newTab = screen.getByText(PARTNER_LEAD_TEXTS.tabNew).closest("button");

    expect(approvedTab?.getAttribute("aria-selected")).toBe("true");
    expect(newTab?.getAttribute("aria-selected")).toBe("false");
  });

  it("4. usePartnerLeadFilters 연동: 거절자가 접수 탭에 미포함되고 rejected 로 분류됨", () => {
    const mockLeads = [
      {
        id: "lead-1",
        name: "신규지원자",
        phone: "010-1111-1111",
        status: "new",
        priority: "normal" as const,
        partnerApprovalStatus: "pending" as const,
        createdAt: "2026-10-20T01:00:00Z",
      },
      {
        id: "lead-2",
        name: "거절된신규지원자",
        phone: "010-2222-2222",
        status: "new",
        priority: "normal" as const,
        partnerApprovalStatus: "rejected" as const,
        createdAt: "2026-10-20T02:00:00Z",
      },
      {
        id: "lead-3",
        name: "면접중지원자",
        phone: "010-3333-3333",
        status: "contacted",
        priority: "high" as const,
        partnerApprovalStatus: "pending" as const,
        createdAt: "2026-10-20T03:00:00Z",
      },
      {
        id: "lead-4",
        name: "승인완료지원자",
        phone: "010-4444-4444",
        status: "contacted",
        priority: "high" as const,
        partnerApprovalStatus: "approved" as const,
        createdAt: "2026-10-20T04:00:00Z",
      },
    ];

    const { result } = renderHook(() => usePartnerLeadFilters(mockLeads));

    expect(result.current.counts.all).toBe(4);
    expect(result.current.counts.new).toBe(1);
    expect(result.current.counts.interview).toBe(1);
    expect(result.current.counts.approved).toBe(1);
    expect(result.current.counts.rejected).toBe(1);

    act(() => {
      result.current.setStageFilter("new");
    });
    expect(result.current.filteredLeads).toHaveLength(1);
    expect(result.current.filteredLeads[0].name).toBe("신규지원자");

    act(() => {
      result.current.setStageFilter("rejected");
    });
    expect(result.current.filteredLeads).toHaveLength(1);
    expect(result.current.filteredLeads[0].name).toBe("거절된신규지원자");
  });
});
