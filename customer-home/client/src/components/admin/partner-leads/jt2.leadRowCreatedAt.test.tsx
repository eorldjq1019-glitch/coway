// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import React from "react";
import { render } from "@testing-library/react";
import { PartnerLeadRow, type PartnerLeadItem } from "./PartnerLeadRow";

const baseLead: PartnerLeadItem = {
  id: "lead-1",
  name: "홍길동",
  phone: "010-1234-5678",
  status: "applied",
  createdAt: "2026-10-31T05:07:00Z",
  priority: "normal",
  preferredTime: "오전",
  preferredContactMethod: "전화",
  partnerApprovalStatus: "pending",
  noResponseCount: 0,
  duplicateCount: 1,
};

describe("PL-JT2 PartnerLeadRow createdAt display", () => {
  it("renders KST reception date and time in .lead-created-at when valid", () => {
    const { container } = render(
      <table>
        <tbody>
          <PartnerLeadRow
            lead={baseLead}
            isSelected={false}
            onSelect={() => {}}
            onStatusChange={async () => {}}
          />
        </tbody>
      </table>
    );

    const createdAtEl = container.querySelector(".lead-created-at");
    expect(createdAtEl).not.toBeNull();
    // 2026-10-31T05:07:00Z -> KST is 14:07
    expect(createdAtEl?.textContent).toContain("10. 31.");
    expect(createdAtEl?.textContent).toContain("14:07");
    expect(createdAtEl?.textContent).toContain("접수");
  });

  it("does not render .lead-created-at if createdAt is invalid", () => {
    const invalidLead: PartnerLeadItem = {
      ...baseLead,
      createdAt: "x" as any,
    };

    const { container } = render(
      <table>
        <tbody>
          <PartnerLeadRow
            lead={invalidLead}
            isSelected={false}
            onSelect={() => {}}
            onStatusChange={async () => {}}
          />
        </tbody>
      </table>
    );

    const createdAtEl = container.querySelector(".lead-created-at");
    expect(createdAtEl).toBeNull();
  });
});
