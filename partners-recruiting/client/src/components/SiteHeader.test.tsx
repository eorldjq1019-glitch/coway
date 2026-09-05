import { describe, it, expect, afterEach } from "vitest";
import React from "react";
import { render, screen, cleanup } from "@testing-library/react";
import { SiteHeader } from "./SiteHeader";

describe("SiteHeader (Portrait Floating Pill Nav)", () => {
  afterEach(() => {
    cleanup();
  });
  it("CTA 링크 /apply가 존재한다", () => {
    render(<SiteHeader />);
    const applyLink = screen.getByText("신청하기");
    expect(applyLink).toBeDefined();
    expect(applyLink.getAttribute("href")).toBe("/apply");
  });

  it("현재 라우트 칩에 aria-current='page'가 설정된다", () => {
    render(<SiteHeader />);
    const homeTab = screen.getByText("파트너스란");
    expect(homeTab.getAttribute("aria-current")).toBe("page");
  });
});
