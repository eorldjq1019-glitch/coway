import { describe, it, expect, afterEach, vi } from "vitest";
import React from "react";
import { render, screen, cleanup, fireEvent, act } from "@testing-library/react";
import { SiteHeader } from "./SiteHeader";

let mockLocation = "/";
vi.mock("wouter", async (importOriginal) => {
  const actual = await importOriginal<typeof import("wouter")>();
  return {
    ...actual,
    useLocation: () => [mockLocation, vi.fn()],
  };
});

describe("SiteHeader (Brand Redesign)", () => {
  afterEach(() => {
    cleanup();
    mockLocation = "/";
    window.scrollY = 0;
  });

  it("로고 img src·alt 및 srcSet이 정상 설정된다", () => {
    render(<SiteHeader />);
    const logoImg = screen.getByAltText("코웨이") as HTMLImageElement;
    expect(logoImg).toBeDefined();
    expect(logoImg.getAttribute("src")).toContain("coway-logo-circle-64.webp");
    expect(logoImg.getAttribute("srcset") || logoImg.getAttribute("srcSet")).toContain("coway-logo-circle-32.webp");
    expect(logoImg.getAttribute("width")).toBe("32");
    expect(logoImg.getAttribute("height")).toBe("32");
  });

  it("스크롤 40px 이상 시 scrolled 클래스가 토글된다", () => {
    const { container } = render(<SiteHeader />);
    const nav = container.querySelector("nav");
    expect(nav).not.toBeNull();
    expect(nav?.classList.contains("scrolled")).toBe(false);

    act(() => {
      Object.defineProperty(window, "scrollY", { value: 50, writable: true });
      window.dispatchEvent(new Event("scroll"));
    });
    expect(nav?.classList.contains("scrolled")).toBe(true);

    act(() => {
      Object.defineProperty(window, "scrollY", { value: 10, writable: true });
      window.dispatchEvent(new Event("scroll"));
    });
    expect(nav?.classList.contains("scrolled")).toBe(false);
  });

  it("글자 크기 컨트롤 버튼 클릭 시 팝오버가 열리고 Esc 키로 닫힌다", () => {
    render(<SiteHeader />);
    const triggerBtn = screen.getByLabelText("글자 크기 조절");
    expect(triggerBtn.getAttribute("aria-haspopup")).toBe("true");

    fireEvent.click(triggerBtn);
    expect(screen.getByLabelText("글자 크기 설정")).toBeDefined();
    expect(screen.getByLabelText("글자 크기 줄이기")).toBeDefined();
    expect(screen.getByLabelText("글자 크기 키우기")).toBeDefined();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByLabelText("글자 크기 설정")).toBeNull();
  });

  it("/apply 경로에서는 신청하기 버튼이 렌더링되지 않는다", () => {
    mockLocation = "/apply";
    render(<SiteHeader />);
    expect(screen.queryByText("신청하기")).toBeNull();
  });

  it("홈 경로에서는 신청하기 rainbow-outline 버튼이 렌더링된다", () => {
    render(<SiteHeader />);
    const applyLink = screen.getByText("신청하기");
    expect(applyLink).toBeDefined();
    expect(applyLink.getAttribute("href")).toBe("/apply");
    expect(applyLink.classList.contains("rainbow-outline")).toBe(true);
  });

  it("현재 라우트 탭에 aria-current='page'가 설정된다", () => {
    render(<SiteHeader />);
    const homeTab = screen.getByText("공식대리점이란");
    expect(homeTab.getAttribute("aria-current")).toBe("page");
    expect(homeTab.getAttribute("aria-selected")).toBe("true");
  });

  it("경로 '/'에서 브랜드 블록 클릭 시 window.scrollTo가 1회 호출되고 top이 0이다", () => {
    mockLocation = "/";
    const scrollToMock = vi.fn();
    window.scrollTo = scrollToMock;

    render(<SiteHeader />);
    const brandLink = screen.getByLabelText("코웨이 더좋은 공식대리점 홈으로 이동");
    fireEvent.click(brandLink);

    expect(scrollToMock).toHaveBeenCalledTimes(1);
    expect(scrollToMock).toHaveBeenCalledWith(
      expect.objectContaining({ top: 0, behavior: "smooth" })
    );
  });

  it("경로 '/strength'에서 브랜드 블록 클릭 시 scrollTo가 0회 호출된다", () => {
    mockLocation = "/strength";
    const scrollToMock = vi.fn();
    window.scrollTo = scrollToMock;

    render(<SiteHeader />);
    const brandLink = screen.getByLabelText("코웨이 더좋은 공식대리점 홈으로 이동");
    fireEvent.click(brandLink);

    expect(scrollToMock).toHaveBeenCalledTimes(0);
  });

  it("경로 '/'에서 공식대리점이란 탭 클릭 시 window.scrollTo가 1회 호출된다", () => {
    mockLocation = "/";
    const scrollToMock = vi.fn();
    window.scrollTo = scrollToMock;

    render(<SiteHeader />);
    const homeTab = screen.getByRole("tab", { name: "공식대리점이란" });
    fireEvent.click(homeTab);

    expect(scrollToMock).toHaveBeenCalledTimes(1);
    expect(scrollToMock).toHaveBeenCalledWith(
      expect.objectContaining({ top: 0, behavior: "smooth" })
    );
  });

  it("prefers-reduced-motion: reduce 환경에서는 behavior: 'auto'로 scrollTo가 호출된다", () => {
    mockLocation = "/";
    const scrollToMock = vi.fn();
    window.scrollTo = scrollToMock;

    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    render(<SiteHeader />);
    const brandLink = screen.getByLabelText("코웨이 더좋은 공식대리점 홈으로 이동");
    fireEvent.click(brandLink);

    expect(scrollToMock).toHaveBeenCalledTimes(1);
    expect(scrollToMock).toHaveBeenCalledWith({ top: 0, behavior: "auto" });
  });

  it("모바일 레이아웃 클래스 단언: 헤더 루트 overflow-x-clip 및 탭 그룹 overflow-x-auto", () => {
    const { container } = render(<SiteHeader />);
    const header = container.querySelector("header");
    expect(header?.className).toContain("overflow-x-clip");

    const tablist = container.querySelector("[role='tablist']");
    expect(tablist?.className).toContain("overflow-x-auto");
    expect(tablist?.className).toContain("no-scrollbar");
  });
});
