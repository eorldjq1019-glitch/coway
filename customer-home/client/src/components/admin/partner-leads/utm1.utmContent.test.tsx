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

describe("PL-UTM1 PartnerLeadRow utmContent display", () => {
  it("U1 표 행에 소재 이름까지 보인다", () => {
    const lead: PartnerLeadItem = {
      ...baseLead,
      utmSource: "meta",
      utmMedium: "paid_social",
      utmCampaign: "spring",
      utmContent: "video_a",
    };
    const { container } = render(
      <table>
        <tbody>
          <PartnerLeadRow
            lead={lead}
            isSelected={false}
            onSelect={() => {}}
            onStatusChange={async () => {}}
          />
        </tbody>
      </table>
    );
    expect(container.textContent).toContain("meta / paid_social / spring / video_a");
  });

  it("U2 소재 이름이 없으면 예전과 같다", () => {
    const lead: PartnerLeadItem = {
      ...baseLead,
      utmSource: "meta",
      utmCampaign: "spring",
    };
    const { container } = render(
      <table>
        <tbody>
          <PartnerLeadRow
            lead={lead}
            isSelected={false}
            onSelect={() => {}}
            onStatusChange={async () => {}}
          />
        </tbody>
      </table>
    );
    expect(container.textContent).toContain("meta / spring");
    expect(container.textContent).not.toContain(" / undefined");
    expect(container.textContent).not.toContain(" / null");
  });
});
