/** @vitest-environment jsdom */
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { LeadIntakeInfo } from "./LeadIntakeInfo";

describe("LeadIntakeInfo (Admin 상담 상세 접수 정보 컴포넌트)", () => {
  afterEach(() => {
    cleanup();
  });

  it("세 값(intakeIntent, interestCategories, note) 모두 없으면 null 렌더", () => {
    const { container: c1 } = render(<LeadIntakeInfo lead={{}} />);
    expect(c1.firstChild).toBeNull();

    const { container: c2 } = render(<LeadIntakeInfo lead={null} />);
    expect(c2.firstChild).toBeNull();

    const { container: c3 } = render(
      <LeadIntakeInfo
        lead={{
          intakeIntent: null,
          planJson: { interestCategories: [] },
          contactPreference: { note: "" },
        }}
      />
    );
    expect(c3.firstChild).toBeNull();
  });

  it("apply -> '렌탈 신청' 라벨 표시", () => {
    render(
      <LeadIntakeInfo
        lead={{
          intakeIntent: "apply",
        }}
      />
    );
    expect(screen.getByText("렌탈 신청")).toBeDefined();
  });

  it("note 표시 -> 고객 메모 텍스트 노출", () => {
    render(
      <LeadIntakeInfo
        lead={{
          contactPreference: {
            note: "저녁 7시 이후 연락 부탁드립니다",
          },
        }}
      />
    );
    expect(screen.getByText("저녁 7시 이후 연락 부탁드립니다")).toBeDefined();
  });

  it("관심 품목(interestCategories) 표시", () => {
    render(
      <LeadIntakeInfo
        lead={{
          planJson: {
            interestCategories: ["water-purifier", "air-care"],
          },
        }}
      />
    );
    expect(screen.getByText("water-purifier, air-care")).toBeDefined();
  });
});
