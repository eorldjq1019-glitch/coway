// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SiteFooter } from "./SiteFooter";

let mockConfigData: any = {
  businessInfo: null,
};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: {
        useQuery: () => ({
          data: mockConfigData,
          isLoading: false,
        }),
      },
    },
  },
}));

afterEach(() => {
  cleanup();
  mockConfigData = { businessInfo: null };
});

describe("SiteFooter", () => {
  it("renders without business info when businessInfo is empty/null", () => {
    mockConfigData = { businessInfo: null };
    const { container } = render(<SiteFooter />);

    expect(screen.getByText("개인정보처리방침")).toBeTruthy();
    expect(screen.getByText("이용약관")).toBeTruthy();
    expect(screen.queryByTestId("footer-biz-info")).toBeNull();

    // Coway Co.Ltd string must be completely absent
    expect(container.textContent).not.toContain("Coway Co");
    expect(container.textContent).not.toContain("Coway Co.Ltd");
    expect(screen.getByText(/© 코웨이 더좋은 공식대리점 지점 운영/)).toBeTruthy();
  });

  it("renders business info line when businessInfo has values", () => {
    mockConfigData = {
      businessInfo: {
        companyName: "코빌 지점",
        bizNumber: "123-45-67890",
        address: "서울시 강남구",
        csPhone: "1588-0000",
      },
    };
    const { container } = render(<SiteFooter />);

    const bizInfo = screen.getByTestId("footer-biz-info");
    expect(bizInfo).toBeTruthy();
    expect(bizInfo.textContent).toContain("상호: 코빌 지점");
    expect(bizInfo.textContent).toContain("사업자등록번호: 123-45-67890");
    expect(screen.getByText(/© 코빌 지점/)).toBeTruthy();

    // Coway Co must still be absent
    expect(container.textContent).not.toContain("Coway Co");
  });
});
