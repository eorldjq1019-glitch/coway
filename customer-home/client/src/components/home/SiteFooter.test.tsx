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

    expect(screen.getByText("footer.privacy")).toBeTruthy();
    expect(screen.getByText("footer.terms")).toBeTruthy();

    expect(container.textContent).toContain("유한회사 더좋은컴퍼니");
    expect(container.textContent).toContain("대표자: 장종호");
    expect(container.textContent).toContain("사업자등록번호: 164-81-03858");
    expect(container.textContent).toContain("부산광역시 동구 중앙대로 263, 지하 1층 505호(초량동, 국제오피스텔)");
    expect(container.textContent).toContain("이메일: eorldjq1019@gmail.com");

    // 카피라이트가 "더좋은컴퍼니"를 포함
    expect(container.textContent).toContain("더좋은컴퍼니");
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
    expect(container.textContent).not.toContain("164-81-03858");
    expect(container.textContent).toContain("유한회사 더좋은컴퍼니");
  });

  it("(c) csPhone 이 비면 고객센터 줄이 없고, email 이 비면 기본 이메일이 보임", () => {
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

    expect(container.textContent).not.toContain("고객 상담 / 접수 안내");
    expect(container.textContent).toContain("eorldjq1019@gmail.com");
  });
});
