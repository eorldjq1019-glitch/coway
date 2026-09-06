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
  },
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
  isChunkLoadError,
  CHUNK_RELOAD_KEY,
} from "./lazyWithReload";

describe("lazyWithReload", () => {
  beforeEach(() => {
    sessionStorage.clear();
    reloadMock.mockClear();
  });

  it("1. 첫 청크 실패 시 location.reload 1회 호출 및 sessionStorage 플래그 기록", () => {
    const error = new Error("Failed to fetch dynamically imported module /assets/Foo.js");
    expect(() => handleChunkLoadFailure(error)).not.toThrow();
    expect(reloadMock).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(CHUNK_RELOAD_KEY)).toBe("true");
  });

  it("2. 연속 청크 오류 2회째 reload 미호출 및 에러 throw", () => {
    sessionStorage.setItem(CHUNK_RELOAD_KEY, "true");
    const error = new Error("Failed to fetch dynamically imported module /assets/Foo.js");
    expect(() => handleChunkLoadFailure(error)).toThrow(error);
    expect(reloadMock).not.toHaveBeenCalled();
  });

  it("3. 비청크 오류는 reload 미호출 및 바로 에러 throw", () => {
    const nonChunkError = new Error("General business logic failure");
    expect(isChunkLoadError(nonChunkError)).toBe(false);
    expect(() => handleChunkLoadFailure(nonChunkError)).toThrow(nonChunkError);
    expect(reloadMock).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(CHUNK_RELOAD_KEY)).toBeNull();
  });

  it("4. Expected a JavaScript 메시지 청크 오류 인식 확인", () => {
    const jsError = new Error("Expected a JavaScript module script but the server responded with a MIME type");
    expect(isChunkLoadError(jsError)).toBe(true);
    expect(() => handleChunkLoadFailure(jsError)).not.toThrow();
    expect(reloadMock).toHaveBeenCalledTimes(1);
  });

  it("5. 성공 시에도 reload 플래그 유지 (세션당 1회 고정)", async () => {
    sessionStorage.setItem(CHUNK_RELOAD_KEY, "true");
    const successFactory = () => Promise.resolve({ default: () => React.createElement("div", null, "성공 컴포넌트") });
    const LazyComp = lazyWithReload(successFactory);

    render(
      React.createElement(
        Suspense,
        { fallback: React.createElement("div", null, "로딩 중...") },
        React.createElement(LazyComp)
      )
    );

    await vi.waitFor(() => {
      expect(sessionStorage.getItem(CHUNK_RELOAD_KEY)).toBe("true");
    });
  });
});
