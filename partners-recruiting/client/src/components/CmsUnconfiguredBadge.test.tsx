// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { CmsUnconfiguredBadge, checkIsAdmin } from "./CmsUnconfiguredBadge";

const mockStorage: Record<string, string> = {};
const fakeLocalStorage = {
  getItem: (k: string) => mockStorage[k] ?? null,
  setItem: (k: string, v: string) => {
    mockStorage[k] = v;
  },
  removeItem: (k: string) => {
    delete mockStorage[k];
  },
  clear: () => {
    for (const k of Object.keys(mockStorage)) delete mockStorage[k];
  },
};

Object.defineProperty(window, "localStorage", {
  value: fakeLocalStorage,
  writable: true,
});

describe("CmsUnconfiguredBadge", () => {
  beforeEach(() => {
    window.history.pushState({}, "", "/");
    document.cookie = "";
    fakeLocalStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.history.pushState({}, "", "/");
    document.cookie = "";
    fakeLocalStorage.clear();
  });

  it("renders nothing when user is not an admin", () => {
    expect(checkIsAdmin()).toBe(false);
    render(<CmsUnconfiguredBadge label="테스트" />);
    expect(screen.queryByTestId("cms-unconfigured-badge")).toBeNull();
  });

  it("renders badge when admin query param is present", () => {
    window.history.pushState({}, "", "/?admin=1");
    expect(checkIsAdmin()).toBe(true);
    render(<CmsUnconfiguredBadge label="슬라이드" />);
    const badge = screen.getByTestId("cms-unconfigured-badge");
    expect(badge).toBeTruthy();
    expect(badge.textContent).toContain("CMS 미입력: 슬라이드");
  });

  it("renders badge when coway_session cookie is present", () => {
    document.cookie = "coway_session=mock-token";
    expect(checkIsAdmin()).toBe(true);
    render(<CmsUnconfiguredBadge label="FAQ" />);
    const badge = screen.getByTestId("cms-unconfigured-badge");
    expect(badge).toBeTruthy();
    expect(badge.textContent).toContain("CMS 미입력: FAQ");
  });

  it("renders badge when isAdmin is in localStorage", () => {
    fakeLocalStorage.setItem("isAdmin", "true");
    expect(checkIsAdmin()).toBe(true);
    render(<CmsUnconfiguredBadge label="사업자정보" />);
    const badge = screen.getByTestId("cms-unconfigured-badge");
    expect(badge).toBeTruthy();
    expect(badge.textContent).toContain("CMS 미입력: 사업자정보");
  });
});
