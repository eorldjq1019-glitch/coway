// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
for (const key of Object.getOwnPropertyNames(dom.window)) {
  if (!(key in globalThis)) {
    (globalThis as any)[key] = (dom.window as any)[key];
  }
}
(globalThis as any).Event = dom.window.Event;
(globalThis as any).CustomEvent = dom.window.CustomEvent;
(globalThis as any).UIEvent = dom.window.UIEvent;
(globalThis as any).MouseEvent = dom.window.MouseEvent;
(globalThis as any).KeyboardEvent = dom.window.KeyboardEvent;
(globalThis as any).FocusEvent = dom.window.FocusEvent;
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
(globalThis as any).requestAnimationFrame = (cb: any) => setTimeout(cb, 0);
(globalThis as any).cancelAnimationFrame = (id: any) => clearTimeout(id);

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";
import { MobileProductModelSheet } from "./MobileProductModelSheet";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

vi.mock("@radix-ui/react-dialog", async () => {
  const actual = await vi.importActual<any>("@radix-ui/react-dialog");
  return {
    ...actual,
    Portal: ({ children }: any) => <div data-testid="portal">{children}</div>,
  };
});

vi.mock("@/lib/trpc", () => ({
  trpc: {
    pricingRules: {
      get: {
        useQuery: () => ({ data: { cards: [] }, isLoading: false }),
      },
    },
    growthRules: { public: { useQuery: () => ({ data: undefined, isLoading: false, isError: false }) } },
  },
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, fallback?: any) => {
      if (typeof fallback === "object" && fallback?.defaultValue) return fallback.defaultValue;
      if (typeof fallback === "string") return fallback;
      return key;
    },
  }),
}));

describe("MobileProductModelSheet image fallback", () => {
  const mockProducts = [
    {
      id: "air-purifier",
      name: "노블 공기청정기",
      category: "공기청정기",
      image: "/manus-storage/nonexistent-air-image.png",
      monthlyFee: 33900,
      variants: [{ id: "v1", name: "기본", monthlyFee: 33900 }],
    },
  ];

  it("모델 이미지 onError 발생 시 매니페스트 썸네일 URL로 교체된다", () => {
    const { container } = render(
      <MobileProductModelSheet
        isOpen={true}
        onClose={vi.fn()}
        categoryKey="air"
        categoryName="공기청정기"
        selectedModelId="air-purifier"
        products={mockProducts}
        onSelectModel={vi.fn()}
      />
    );

    const img = document.querySelector("button img") as HTMLImageElement;
    expect(img).toBeTruthy();
    expect(img.getAttribute("src")).toBe("/manus-storage/nonexistent-air-image.png");

    fireEvent.error(img);

    expect(img.getAttribute("data-fallback-applied")).toBe("true");
    expect(img.src).toMatch(/^https:\/\/pub-[a-zA-Z0-9]+\.r2\.dev\/products\/air\//);
    expect(img.src).toMatch(/\.thumb\.webp$/);
  });

  it("C3: MobileProductModelSheet.css 와 MobileCartSheet.css 에 position: fixed 규칙이 존재한다", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const modelCss = fs.readFileSync(path.resolve(__dirname, "MobileProductModelSheet.css"), "utf-8");
    const cartCss = fs.readFileSync(path.resolve(__dirname, "MobileCartSheet.css"), "utf-8");

    expect(modelCss).toContain(".mobile-model-sheet-container");
    expect(modelCss).toContain("position: fixed");
    expect(modelCss).toContain("bottom: 0");
    expect(modelCss).toContain("translate(-50%, 100%)");

    expect(cartCss).toContain(".mobile-cart-container");
    expect(cartCss).toContain("position: fixed");
    expect(cartCss).toContain("bottom: 0");
    expect(cartCss).toContain("translate(-50%, 100%)");
  });

  it("연결 표에 있는 임시 상품인 경우 상세 하단에 실제 상품 보기 링크가 렌더링된다", () => {
    const placeholderProducts = [
      {
        id: "water-purifier",
        name: "아이콘 정수기 2",
        category: "정수기",
        image: "/images/water.png",
        monthlyFee: 31900,
        variants: [{ id: "v1", name: "기본", monthlyFee: 31900 }],
      },
    ];

    const { container } = render(
      <MobileProductModelSheet
        isOpen={true}
        onClose={vi.fn()}
        categoryKey="water"
        categoryName="정수기"
        selectedModelId="water-purifier"
        products={placeholderProducts}
        onSelectModel={vi.fn()}
      />
    );

    const link = container.querySelector('a[href="/product/mf-p-b1f7b702"]');
    expect(link).toBeTruthy();
    expect(link?.textContent).toContain("실제 상품 보기");
  });
});
