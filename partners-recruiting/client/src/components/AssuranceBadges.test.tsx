import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { AssuranceBadges } from "./AssuranceBadges";

let mockContentData: any = null;

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      content: {
        useQuery: () => ({
          data: mockContentData,
          isLoading: false,
        }),
      },
    },
  },
}));

describe("AssuranceBadges Component - CMS Subtitle & Fallback", () => {
  beforeEach(() => {
    mockContentData = null;
  });

  it("1. CMS 데이터가 없을 때 기본 문구(부담 없이 시작하는 3대 안심 기준)를 렌더링한다", () => {
    render(<AssuranceBadges />);
    expect(screen.getByText(/부담 없이 시작하는/)).toBeDefined();
    expect(screen.getByText("3대 안심 기준")).toBeDefined();
  });

  it("2. CMS에 assurance.subtitle 값이 있으면 해당 커스텀 문구를 렌더링한다", () => {
    mockContentData = [
      {
        key: "assurance.subtitle",
        body: "코웨이 더좋은 공식대리점만의 특별한 3대 안심 보장",
      },
    ];

    render(<AssuranceBadges />);
    expect(screen.getByText("코웨이 더좋은 공식대리점만의 특별한 3대 안심 보장")).toBeDefined();
  });
});
