// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SiteFooter } from "./SiteFooter";

let mockConfigData: any = [];

vi.mock("../../lib/trpc", () => ({
  trpc: {
    systemConfigs: {
      public: {
        useQuery: () => ({
          data: mockConfigData,
          isLoading: false,
        }),
      },
    },
  },
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, opts?: { defaultValue?: string }) => opts?.defaultValue || key,
    language: "ko",
  }),
}));

afterEach(() => {
  cleanup();
  mockConfigData = [];
});

describe("customer-home SiteFooter", () => {
  it("(a) renders default business info when businessInfo is empty/null", () => {
    mockConfigData = [];
    const { container } = render(<SiteFooter />);

    expect(screen.getByText("footer.guide")).toBeTruthy();
    expect(screen.getByText("footer.privacy")).toBeTruthy();
    expect(screen.getByText("footer.terms")).toBeTruthy();
    expect(container.querySelector('a[href="/guide"]')).toBeTruthy();

    expect(container.textContent).toContain("주식회사 코웨이더좋은대리점");
    expect(container.textContent).toContain("대표자: 장종호");
    expect(container.textContent).toContain("사업자등록번호: 505-81-88475");
    expect(container.textContent).toContain("부산광역시 동구 중앙대로 263, 지하 1층 505호(초량동, 국제오피스텔)");
    expect(container.textContent).toContain("이메일: eorldjq1019@gmail.com");

    expect(container.textContent).toContain("코웨이더좋은대리점");
  });

  it("(b) DB 에 bizNumber 가 다른 값이면 DB 값이 이김", () => {
    mockConfigData = [
      {
        key: "business_info",
        valueJson: {
          bizNumber: "999-88-77777",
        },
      },
    ];
    const { container } = render(<SiteFooter />);

    expect(container.textContent).toContain("사업자등록번호: 999-88-77777");
    expect(container.textContent).not.toContain("505-81-88475");
    expect(container.textContent).toContain("주식회사 코웨이더좋은대리점");
  });

  it("(c) csPhone 이 비면 기본 csPhone(010-7706-8935)이 보이고, email 이 비면 기본 이메일이 보임", () => {
    mockConfigData = [
      {
        key: "business_info",
        valueJson: {
          csPhone: "",
          email: "",
        },
      },
    ];
    const { container } = render(<SiteFooter />);

    expect(container.textContent).toContain("고객 상담 / 접수 안내: 010-7706-8935");
    expect(container.textContent).toContain("eorldjq1019@gmail.com");
  });

  it("(d) 운영 설정에 csPhone 이 없을 때 '010-7706-8935' 가 보이고, 운영 설정 값이 있으면 그 값이 우선", () => {
    mockConfigData = [];
    const { container, rerender } = render(<SiteFooter />);
    expect(container.textContent).toContain("010-7706-8935");

    mockConfigData = [
      {
        key: "business_info",
        valueJson: {
          csPhone: "02-1234-5678",
        },
      },
    ];
    rerender(<SiteFooter />);
    expect(container.textContent).toContain("02-1234-5678");
    expect(container.textContent).not.toContain("010-7706-8935");
  });

  it("(e) does not render 법정보관", () => {
    mockConfigData = [];
    const { container } = render(<SiteFooter />);
    expect(container.textContent).not.toContain("법정보관");
  });

  it("(f) does not render 공식 파트너", () => {
    mockConfigData = [];
    const { container } = render(<SiteFooter />);
    expect(container.textContent).not.toContain("공식 파트너");
    expect(container.textContent).toContain("공식대리점");
  });

  it("(g) renders /guide link with footer.guide text", () => {
    mockConfigData = [];
    const { container } = render(<SiteFooter />);
    const guideLink = container.querySelector('a[href="/guide"]');
    expect(guideLink).toBeTruthy();
    expect(guideLink?.textContent).toContain("footer.guide");
  });
});
