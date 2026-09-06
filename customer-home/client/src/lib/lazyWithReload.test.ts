// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });

const reloadMock = vi.fn();
const mockLocation = {
  ...dom.window.location,
  reload: reloadMock,
};

const mockWindow = new Proxy(dom.window, {
  get(target, prop, receiver) {
    if (prop === "location") return mockLocation;
    return Reflect.get(target, prop, receiver);
  }
});

(globalThis as any).window = mockWindow;
(globalThis as any).document = dom.window.document;
(globalThis as any).sessionStorage = dom.window.sessionStorage;
(globalThis as any).HTMLElement = dom.window.HTMLElement;
(globalThis as any).Element = dom.window.Element;
(globalThis as any).Node = dom.window.Node;

import { describe, it, expect, vi, beforeEach } from "vitest";
import React, { Suspense } from "react";
import { render } from "@testing-library/react";
import {
  lazyWithReload,
  handleChunkLoadFailure,
  CHUNK_RELOAD_KEY,
} from "./lazyWithReload";

describe("lazyWithReload", () => {
  beforeEach(() => {
    sessionStorage.clear();
    reloadMock.mockClear();
  });

  it("1. 첫 실패 시 location.reload 1회 호출 및 sessionStorage 플래그 기록", () => {
    const error = new Error("Failed to fetch dynamically imported module /assets/Foo.js");
    
    expect(() => handleChunkLoadFailure(error)).not.toThrow();
    expect(reloadMock).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(CHUNK_RELOAD_KEY)).toBe("true");
  });

  it("2. 두 번째 실패 시(이미 플래그 존재) reload 미호출 및 에러 throw", () => {
    sessionStorage.setItem(CHUNK_RELOAD_KEY, "true");
    const error = new Error("Failed to fetch dynamically imported module /assets/Foo.js");

    expect(() => handleChunkLoadFailure(error)).toThrow(error);
    expect(reloadMock).not.toHaveBeenCalled();
  });

  it("3. lazyWithReload 컴포넌트 렌더링 시 첫 로드 실패 트리거 검증", async () => {
    const failingFactory = () => Promise.reject(new Error("Failed to fetch dynamically imported module"));
    const LazyComponent = lazyWithReload(failingFactory);

    render(
      React.createElement(
        Suspense,
        { fallback: React.createElement("div", null, "로딩 중...") },
        React.createElement(LazyComponent)
      )
    );

    await vi.waitFor(() => {
      expect(reloadMock).toHaveBeenCalledTimes(1);
    });
    expect(sessionStorage.getItem(CHUNK_RELOAD_KEY)).toBe("true");
  });
});
