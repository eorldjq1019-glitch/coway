// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { PartnerLeadRow, type PartnerLeadItem } from "./PartnerLeadRow";
import { PARTNER_LEAD_TEXTS } from "./partnerLeadTexts";

const baseLead: PartnerLeadItem = {
  id: "lead-1",
  name: "홍길동",
  phone: "010-1234-5678",
  status: "new",
  priority: "normal",
  preferredTime: "오후",
  preferredContactMethod: "전화",
  partnerApprovalStatus: "approved",
  noResponseCount: 0,
  createdAt: new Date(),
  duplicateCount: 1,
};

describe("sjf5.reissueBadge in PartnerLeadRow", () => {
  beforeEach(() => {
    cleanup();
  });

  it("portalReissueRequestedAt이 있으면 행에 '링크 재발급 요청' 표시", () => {
    const leadWithReissue: PartnerLeadItem = {
      ...baseLead,
      portalReissueRequestedAt: "2026-10-29T10:00:00.000Z",
    };
    render(
      <PartnerLeadRow
        lead={leadWithReissue}
        isSelected={false}
        onSelect={() => {}}
        onStatusChange={() => {}}
      />
    );
    expect(screen.getByText(PARTNER_LEAD_TEXTS.reissueRequested)).toBeTruthy();
  });

  it("portalReissueRequestedAt이 없으면 표시 없음", () => {
    render(
      <PartnerLeadRow
        lead={baseLead}
        isSelected={false}
        onSelect={() => {}}
        onStatusChange={() => {}}
      />
    );
    expect(screen.queryByText(PARTNER_LEAD_TEXTS.reissueRequested)).toBeNull();
  });
});
