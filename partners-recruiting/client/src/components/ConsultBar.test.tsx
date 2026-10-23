import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { ConsultBar } from "./ConsultBar";

let observerCallback: (entries: Array<{ isIntersecting: boolean }>) => void;

class MockIntersectionObserver {
  constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
    observerCallback = cb;
  }
  observe = vi.fn();
  disconnect = vi.fn();
  unobserve = vi.fn();
}

describe("ConsultBar - PL-C25 safe area, 44px touch target, focus hide", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
    document.body.style.paddingBottom = "";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
    document.body.style.paddingBottom = "";
  });

  it("1. 히어로 CTA 벗어남 시 표시되며, 입력 focusin 시 숨김, focusout 시 다시 보임, 체크박스는 유지", () => {
    const hero = document.createElement("div");
    hero.id = "hero-cta";
    document.body.appendChild(hero);

    const textInput = document.createElement("input");
    textInput.type = "text";
    document.body.appendChild(textInput);

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    document.body.appendChild(checkbox);

    render(<ConsultBar heroTargetId="hero-cta" />);

    // 히어로 CTA 벗어남 알림
    act(() => {
      observerCallback([{ isIntersecting: false }]);
    });
    expect(screen.getByRole("region", { name: "상담 신청 빠른 실행" })).toBeDefined();

    // 입력창 focusin -> 숨김
    act(() => {
      textInput.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    });
    expect(screen.queryByRole("region", { name: "상담 신청 빠른 실행" })).toBeNull();

    // 입력창 focusout -> 다시 표시
    act(() => {
      textInput.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    expect(screen.getByRole("region", { name: "상담 신청 빠른 실행" })).toBeDefined();

    // 체크박스 focusin -> 숨겨지지 않고 그대로 표시
    act(() => {
      checkbox.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    });
    expect(screen.getByRole("region", { name: "상담 신청 빠른 실행" })).toBeDefined();
  });

  it("2. 히어로 CTA가 보이는 중 입력 blur(focusout) 되어도 여전히 숨김 유지", () => {
    const hero = document.createElement("div");
    hero.id = "hero-cta";
    document.body.appendChild(hero);

    const textInput = document.createElement("input");
    textInput.type = "text";
    document.body.appendChild(textInput);

    render(<ConsultBar heroTargetId="hero-cta" />);

    // 히어로 CTA가 화면에 보임 (isIntersecting = true)
    act(() => {
      observerCallback([{ isIntersecting: true }]);
    });
    expect(screen.queryByRole("region", { name: "상담 신청 빠른 실행" })).toBeNull();

    // 포커스 아웃 발생해도 히어로가 보이므로 여전히 숨김
    act(() => {
      textInput.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    expect(screen.queryByRole("region", { name: "상담 신청 빠른 실행" })).toBeNull();
  });

  it("3. body 인라인 paddingBottom 설정이 0(설정하지 않음, css 단일 출처)이다", () => {
    render(<ConsultBar heroTargetId="none-existing" />);
    expect(document.body.style.paddingBottom).toBe("");
  });

  it("4. 신청 링크 클래스에 min-h-[44px] 및 min-w-[44px]가 포함되어 있다", () => {
    render(<ConsultBar heroTargetId="none-existing" />);
    const link = screen.getByRole("link", { name: "신청하기" });
    expect(link.className).toContain("min-h-[44px]");
    expect(link.className).toContain("min-w-[44px]");
  });

  it("5. 언마운트 시 addEventListener / removeEventListener 짝이 맞아 리스너를 해제한다", () => {
    const addedEvents: string[] = [];
    const removedEvents: string[] = [];

    const originalAdd = document.addEventListener.bind(document);
    const originalRemove = document.removeEventListener.bind(document);

    const addSpy = vi.spyOn(document, "addEventListener").mockImplementation((type, listener, options) => {
      addedEvents.push(type);
      originalAdd(type, listener, options);
    });

    const removeSpy = vi.spyOn(document, "removeEventListener").mockImplementation((type, listener, options) => {
      removedEvents.push(type);
      originalRemove(type, listener, options);
    });

    const { unmount } = render(<ConsultBar heroTargetId="none-existing" />);
    expect(addedEvents).toContain("focusin");
    expect(addedEvents).toContain("focusout");

    unmount();
    expect(removedEvents).toContain("focusin");
    expect(removedEvents).toContain("focusout");

    addSpy.mockRestore();
    removeSpy.mockRestore();
  });
});
