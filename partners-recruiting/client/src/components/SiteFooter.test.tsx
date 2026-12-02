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
  it("(a) renders default business info when businessInfo is empty/null (기본값 도입)", () => {
    mockConfigData = { businessInfo: null };
    const { container } = render(<SiteFooter />);

    expect(screen.getByText("개인정보처리방침")).toBeTruthy();
    expect(screen.getByText("이용약관")).toBeTruthy();

    const bizInfo = screen.getByTestId("footer-biz-info");
    expect(bizInfo).toBeTruthy();
    expect(bizInfo.textContent).toContain("상호: 장팀장렌탈");
    expect(bizInfo.textContent).toContain("대표자: 장종호");
    expect(bizInfo.textContent).toContain("사업자등록번호: 783-61-00917");
    expect(bizInfo.textContent).toContain("주소: 경상남도 김해시 내덕로148번길 38-7, 3층 302호(내덕동)");
    expect(bizInfo.textContent).toContain("이메일: eorldjq1019@gmail.com");

    // Coway Co.Ltd string must be completely absent
    expect(container.textContent).not.toContain("Coway Co");
    expect(container.textContent).not.toContain("Coway Co.Ltd");
    expect(screen.getByText(/© 장팀장렌탈/)).toBeTruthy();
  });

  it("(b) DB 에 bizNumber 가 다른 값이면 DB 값이 이김", () => {
    mockConfigData = {
      businessInfo: {
        bizNumber: "999-88-77777",
      },
    };
    render(<SiteFooter />);

    const bizInfo = screen.getByTestId("footer-biz-info");
    expect(bizInfo).toBeTruthy();
    expect(bizInfo.textContent).toContain("사업자등록번호: 999-88-77777");
    expect(bizInfo.textContent).not.toContain("783-61-00917");
    expect(bizInfo.textContent).toContain("상호: 장팀장렌탈");
  });

  it("(c) csPhone 이 비면 고객센터 줄이 없고, email 이 비면 기본 이메일이 보임", () => {
    mockConfigData = {
      businessInfo: {
        csPhone: "",
        email: "",
      },
    };
    render(<SiteFooter />);

    const bizInfo = screen.getByTestId("footer-biz-info");
    expect(bizInfo).toBeTruthy();
    expect(bizInfo.textContent).not.toContain("고객센터");
    expect(bizInfo.textContent).toContain("eorldjq1019@gmail.com");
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
