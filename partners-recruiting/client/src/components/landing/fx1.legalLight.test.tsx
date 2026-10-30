// @vitest-environment jsdom
import React from "react";
import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import LegalPage from "../../pages/LegalPage";

let mockDocData: any = {
  title: "개인정보처리방침",
  effectiveDate: "2026-10-31",
  version: 1,
  contentMd: "# 제1조 (목적)\n\n장팀장렌탈 개인정보처리방침 본문입니다.",
};

vi.mock("wouter", () => ({
  useLocation: () => ["/privacy", vi.fn()],
  Link: ({ href, children, ...props }: any) => <a href={href} {...props}>{children}</a>,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      legalDoc: {
        useQuery: () => ({ data: mockDocData, isLoading: false, isError: false }),
      },
    },
  },
}));

vi.mock("@/components/landing/LandingFooter", () => ({
  LandingFooter: () => <footer data-testid="landing-footer">LandingFooter</footer>,
}));

describe("PL-FX1: 법적 고지 페이지 라이트 테마 고정 검증", () => {
  beforeEach(() => {
    document.documentElement.classList.add("dark");
  });

  afterEach(() => {
    cleanup();
    document.documentElement.classList.remove("dark");
  });

  it("html.dark 상태에서도 래퍼, 제목, 카드에 Tailwind 다크/테마 클래스가 없고 lp-legal이 존재한다", () => {
    const { container } = render(<LegalPage />);
    const root = container.firstElementChild as HTMLElement;

    expect(root).toBeTruthy();
    expect(root.className).toContain("lp-legal");
    expect(root.className).not.toContain("bg-background");
    expect(root.className).not.toContain("text-foreground");
    expect(root.className).not.toContain("dark:");

    const header = container.querySelector(".lp-header") as HTMLElement;
    expect(header).toBeTruthy();
    expect(header.className).not.toContain("bg-card");
    expect(header.className).not.toContain("border-border");

    const h1 = container.querySelector("h1") as HTMLElement;
    expect(h1).toBeTruthy();
    expect(h1.className).not.toContain("text-foreground");

    const card = container.querySelector(".lp-legal-card") as HTMLElement;
    expect(card).toBeTruthy();
    expect(card.className).not.toContain("bg-card");
    expect(card.className).not.toContain("border-border");

    const p = container.querySelector(".legal-md-p") as HTMLElement;
    expect(p).toBeTruthy();
    expect(p.className).not.toContain("text-foreground");
  });

  it("landing.css 원문에 .lp-legal 및 html.dark .lp-legal 스타일 규칙이 정의되어 있다", () => {
    const cssPath = path.resolve(__dirname, "../../styles/landing.css");
    const cssContent = fs.readFileSync(cssPath, "utf-8");

    expect(cssContent).toContain(".lp-legal");
    expect(cssContent).toContain("var(--white)");
    expect(cssContent).toContain("var(--neutral-main)");
    expect(cssContent).toContain("var(--neutral-sub)");
    expect(cssContent).toContain("var(--neutral-weak2)");
    expect(cssContent).toContain("html.dark .lp.lp-legal");
  });
});
