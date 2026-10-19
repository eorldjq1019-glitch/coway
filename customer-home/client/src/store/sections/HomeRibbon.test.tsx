// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { HomeRibbon, RibbonItem } from "./HomeRibbon";

const mockItems: RibbonItem[] = [
  { id: "p1", name: "노블 정수기", imageUrl: "/img1.jpg", monthlyFeeFormatted: "19,900", linkUrl: "/product/p1" },
  { id: "p2", name: "아이콘 얼음정수기", imageUrl: "/img2.jpg", monthlyFeeFormatted: "29,900", linkUrl: "/product/p2" },
  { id: "p3", name: "비렉스 안마의자", imageUrl: "/img3.jpg", monthlyFeeFormatted: "39,900", linkUrl: "/product/p3" },
  { id: "p4", name: "싱글파워 공기청정기", imageUrl: "/img4.jpg", monthlyFeeFormatted: "49,900", linkUrl: "/product/p4" },
  { id: "p5", name: "스마트 매트리스", imageUrl: "/img5.jpg", monthlyFeeFormatted: "59,900", linkUrl: "/product/p5" },
];

describe("HomeRibbon", () => {
  beforeEach(() => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    Object.defineProperty(navigator, "hardwareConcurrency", {
      value: 8,
      configurable: true,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("카드 5장에서 [자세히] 중 tabIndex 0 은 1개뿐이고 그게 activeIndex 카드, 나머지는 -1·pointer-events none", () => {
    render(<HomeRibbon items={mockItems} />);

    const detailLinks = screen.getAllByText("자세히");
    expect(detailLinks).toHaveLength(5);

    const tabIndex0Links = detailLinks.filter((link) => link.getAttribute("tabindex") === "0");
    const tabIndexMinus1Links = detailLinks.filter((link) => link.getAttribute("tabindex") === "-1");

    expect(tabIndex0Links).toHaveLength(1);
    expect(tabIndexMinus1Links).toHaveLength(4);

    const activeLink = detailLinks[0];
    expect(activeLink.getAttribute("tabindex")).toBe("0");
    expect(activeLink.getAttribute("aria-hidden")).toBeNull();
    expect((activeLink as HTMLElement).style.pointerEvents).toBe("auto");

    for (let i = 1; i < 5; i++) {
      const inactiveLink = detailLinks[i];
      expect(inactiveLink.getAttribute("tabindex")).toBe("-1");
      expect(inactiveLink.getAttribute("aria-hidden")).toBe("true");
      expect((inactiveLink as HTMLElement).style.pointerEvents).toBe("none");
    }
  });
});
