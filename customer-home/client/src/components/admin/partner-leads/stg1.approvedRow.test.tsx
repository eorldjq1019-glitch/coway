// @vitest-environment jsdom
import React from "react";
import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { PartnerLeadRow, type PartnerLeadItem, ROW_LEAD_STATUSES } from "./PartnerLeadRow";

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

describe("PL-STG1 승인된 지원자 행 진행 상태 선택칸 표시 제어", () => {
  afterEach(() => {
    cleanup();
  });

  it("(a) partnerApprovalStatus: 'approved', status: 'new' → 선택칸 숨김, '승인 완료' 표시", () => {
    render(
      <PartnerLeadRow
        lead={{ ...mockLead, partnerApprovalStatus: "approved", status: "new" }}
        isSelected={false}
        onSelect={vi.fn()}
        onStatusChange={vi.fn()}
      />
    );

    expect(screen.queryByLabelText("김철수 신청 상태")).toBeNull();
    expect(screen.getByText("승인 완료")).toBeDefined();
  });

  it("(b) partnerApprovalStatus: 'pending', status: 'new' → 선택칸 노출, option 5개", () => {
    render(
      <PartnerLeadRow
        lead={{ ...mockLead, partnerApprovalStatus: "pending", status: "new" }}
        isSelected={false}
        onSelect={vi.fn()}
        onStatusChange={vi.fn()}
      />
    );

    const select = screen.getByLabelText("김철수 신청 상태") as HTMLSelectElement;
    expect(select).toBeDefined();
    const options = select.querySelectorAll("option");
    expect(options.length).toBe(ROW_LEAD_STATUSES.length);
  });

  it("(c) partnerApprovalStatus: 'rejected', status: 'closed' → 선택칸 노출", () => {
    render(
      <PartnerLeadRow
        lead={{ ...mockLead, partnerApprovalStatus: "rejected", status: "closed" }}
        isSelected={false}
        onSelect={vi.fn()}
        onStatusChange={vi.fn()}
      />
    );

    expect(screen.getByLabelText("김철수 신청 상태")).toBeDefined();
  });
});
