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
    const homeTab = screen.getByText("파트너스란");
    expect(homeTab.getAttribute("aria-current")).toBe("page");
    expect(homeTab.getAttribute("aria-selected")).toBe("true");
  });
});
