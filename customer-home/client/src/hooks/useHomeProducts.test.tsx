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

    // 상품이 0개인 것은 오류가 아니다 — 고객에게 빨간 오류 배너 대신 빈 상태를 보여준다(CL-C1 항목 5).
    expect(result.current.status).toBe("empty");
    expect(result.current.products.length).toBe(0);

    const priceStrings = result.current.products
      .map((p) => p.price)
      .filter((price) => typeof price === "string" && price.length > 0);
    expect(priceStrings.length).toBe(0);
  });

  it("3. monthlyFee가 null인 제품 수신 시 크래시 없이 status=ready 및 price='가격 문의' 반환", () => {
    mockPublishedResult.isError = false;
    mockPublishedResult.data = [
      {
        id: "prod-null-fee",
        sceneId: "livingroom",
        name: "노블 정수기 빌트인",
        category: "정수기",
        model: "CHP-7200N",
        monthlyFee: null,
        positions: { desktop: { left: 10, top: 20 }, mobile: { left: 10, top: 20 } },
        variants: [],
      },
    ];

    const { result } = renderHook(() => useHomeProducts(false));

    expect(result.current.status).toBe("ready");
    expect(result.current.products.length).toBe(1);
    expect(result.current.products[0].price).toBe("가격 문의");
  });

  it("4. monthlyFee가 정상 숫자인 제품 수신 시 status=ready 및 price='월 N원~' 반환", () => {
    mockPublishedResult.isError = false;
    mockPublishedResult.data = [
      {
        id: "prod-valid-fee",
        sceneId: "livingroom",
        name: "노블 정수기 빌트인",
        category: "정수기",
        model: "CHP-7200N",
        monthlyFee: 24900,
        positions: { desktop: { left: 10, top: 20 }, mobile: { left: 10, top: 20 } },
        variants: [],
      },
    ];

    const { result } = renderHook(() => useHomeProducts(false));

    expect(result.current.status).toBe("ready");
    expect(result.current.products.length).toBe(1);
    expect(result.current.products[0].price).toBe("월 24,900원~");
  });
});

