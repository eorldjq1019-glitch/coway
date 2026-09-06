// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'><div data-pii='true' id='pii-target'>개인정보</div></div></body></html>", { url: "http://localhost" });
for (const k of ["window", "document", "HTMLElement", "Element", "Node", "Event", "CustomEvent"]) {
  (globalThis as any)[k] = (dom.window as any)[k];
}

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { usePiiVisibilityGuard } from "./usePiiVisibilityGuard";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, opts?: any) => opts?.defaultValue || key,
  }),
}));

describe("usePiiVisibilityGuard (HOTFIX14)", () => {
  beforeEach(() => {
    document.body.innerHTML = "<div id='root'><div data-pii='true' id='pii-target'>개인정보</div></div>";
  });

  it("visibilitychange(hidden) 시 data-pii 영역에 pii-blurred 클래스가 부여된다", () => {
    const onHidden = vi.fn();
    const { result } = renderHook(() => usePiiVisibilityGuard({ onHidden }));

    const target = document.getElementById("pii-target");
    expect(target?.classList.contains("pii-blurred")).toBe(false);

    act(() => {
      Object.defineProperty(document, "visibilityState", {
        value: "hidden",
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(result.current.isBlurred).toBe(true);
    expect(onHidden).toHaveBeenCalledTimes(1);
    expect(target?.classList.contains("pii-blurred")).toBe(true);

    act(() => {
      Object.defineProperty(document, "visibilityState", {
        value: "visible",
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(result.current.isBlurred).toBe(false);
    expect(target?.classList.contains("pii-blurred")).toBe(false);
  });

  it("window blur 이벤트 발생 시 pii-blurred 적용 및 focus 시 해제된다", () => {
    const { result } = renderHook(() => usePiiVisibilityGuard());
    const target = document.getElementById("pii-target");

    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    expect(result.current.isBlurred).toBe(true);
    expect(target?.classList.contains("pii-blurred")).toBe(true);

    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(result.current.isBlurred).toBe(false);
    expect(target?.classList.contains("pii-blurred")).toBe(false);
  });
});
