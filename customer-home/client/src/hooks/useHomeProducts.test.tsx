// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).HTMLElement = dom.window.HTMLElement;
(globalThis as any).Element = dom.window.Element;
(globalThis as any).Node = dom.window.Node;
(globalThis as any).Event = dom.window.Event;
(globalThis as any).CustomEvent = dom.window.CustomEvent;

import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useHomeProducts } from "./useHomeProducts";

let mockPublishedResult = {
  data: undefined as any,
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
};

let mockOrdersResult = {
  data: [] as any[],
  isLoading: false,
  isError: false,
};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    products: {
      published: {
        useQuery: () => mockPublishedResult,
      },
      sceneOrders: {
        useQuery: () => mockOrdersResult,
      },
    },
  },
}));

vi.mock("@/lib/adminCatalog", () => ({
  getStoredCatalog: () => null,
}));

describe("HOTFIX15-A: useHomeProducts real data verification", () => {
  beforeEach(() => {
    mockPublishedResult = {
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
    mockOrdersResult = {
      data: [],
      isLoading: false,
      isError: false,
    };
  });

  it("1. 카탈로그 실패 시 제품 0개 반환 및 status=error 확인", () => {
    mockPublishedResult.isError = true;
    mockPublishedResult.data = undefined;

    const { result } = renderHook(() => useHomeProducts(false));

    expect(result.current.status).toBe("error");
    expect(result.current.products.length).toBe(0);

    const priceStrings = result.current.products
      .map((p) => p.price)
      .filter((price) => typeof price === "string" && price.length > 0);
    expect(priceStrings.length).toBe(0);
  });

  it("2. 카탈로그 빈값(0개) 반환 시 제품 0개 및 가격 문자열 0건 확인", () => {
    mockPublishedResult.isError = false;
    mockPublishedResult.data = [];

    const { result } = renderHook(() => useHomeProducts(false));

    expect(result.current.status).toBe("error");
    expect(result.current.products.length).toBe(0);

    const priceStrings = result.current.products
      .map((p) => p.price)
      .filter((price) => typeof price === "string" && price.length > 0);
    expect(priceStrings.length).toBe(0);
  });
});
