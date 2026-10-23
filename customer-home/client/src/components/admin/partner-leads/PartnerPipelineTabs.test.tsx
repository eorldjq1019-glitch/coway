// @vitest-environment jsdom
import React from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { PartnerPipelineTabs, type PartnerStageCounts } from "./PartnerPipelineTabs";
import { PARTNER_LEAD_TEXTS } from "./partnerLeadTexts";

describe("PartnerPipelineTabs tests (PL-PLD1 4탭 UI 및 필터 연동)", () => {
  afterEach(() => {
    cleanup();
  });

  const dummyCounts: PartnerStageCounts = {
    all: 10,
    new: 7,
    approved: 2,
    rejected: 1,
  };

  it("1. 탭 4종(전체, 지원 중, 승인 완료, 보류·탈락) 렌더링 및 개수 숫자 검증", () => {
    render(
      <PartnerPipelineTabs
        activeTab="all"
        onTabChange={vi.fn()}
        counts={dummyCounts}
      />
    );

    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(4);

    expect(screen.getByText(PARTNER_LEAD_TEXTS.tabAll)).toBeDefined();
    expect(screen.getByText("(10)")).toBeDefined();

    expect(screen.getByText(PARTNER_LEAD_TEXTS.tabNew)).toBeDefined();
    expect(screen.getByText("(7)")).toBeDefined();

    expect(screen.getByText(PARTNER_LEAD_TEXTS.tabApproved)).toBeDefined();
    expect(screen.getByText("(2)")).toBeDefined();

    expect(screen.getByText(PARTNER_LEAD_TEXTS.tabRejected)).toBeDefined();
    expect(screen.getByText("(1)")).toBeDefined();
  });

  it("2. hasMore=true 일 때 개수 옆에 '+' 표시", () => {
    render(
      <PartnerPipelineTabs
        activeTab="all"
        onTabChange={vi.fn()}
        counts={dummyCounts}
        hasMore={true}
      />
    );

    expect(screen.getByText("(10+)")).toBeDefined();
    expect(screen.getByText("(7+)")).toBeDefined();
    expect(screen.getByText("(2+)")).toBeDefined();
    expect(screen.getByText("(1+)")).toBeDefined();
  });

  it("3. 탭 클릭 시 onTabChange 호출 및 선택된 탭 키 전달", () => {
    const handleTabChange = vi.fn();
    render(
      <PartnerPipelineTabs
        activeTab="all"
        onTabChange={handleTabChange}
        counts={dummyCounts}
      />
    );

    const rejectedTab = screen.getByText(PARTNER_LEAD_TEXTS.tabRejected).closest("button");
    expect(rejectedTab).not.toBeNull();
    if (rejectedTab) {
      fireEvent.click(rejectedTab);
      expect(handleTabChange).toHaveBeenCalledWith("rejected");
    }

    const approvedTab = screen.getByText(PARTNER_LEAD_TEXTS.tabApproved).closest("button");
    if (approvedTab) {
      fireEvent.click(approvedTab);
      expect(handleTabChange).toHaveBeenCalledWith("approved");
    }

    const newTab = screen.getByText(PARTNER_LEAD_TEXTS.tabNew).closest("button");
    if (newTab) {
      fireEvent.click(newTab);
      expect(handleTabChange).toHaveBeenCalledWith("new");
    }
  });
});
