// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
for (const key of Object.getOwnPropertyNames(dom.window)) {
  if (!(key in globalThis)) {
    (globalThis as any)[key] = (dom.window as any)[key];
  }
}
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).Event = dom.window.Event;
(globalThis as any).CustomEvent = dom.window.CustomEvent;
(globalThis as any).UIEvent = dom.window.UIEvent;
(globalThis as any).MouseEvent = dom.window.MouseEvent;
(globalThis as any).KeyboardEvent = dom.window.KeyboardEvent;
(globalThis as any).FocusEvent = dom.window.FocusEvent;
(globalThis as any).getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
(globalThis as any).requestAnimationFrame = (cb: any) => setTimeout(cb, 0);
(globalThis as any).cancelAnimationFrame = (id: any) => clearTimeout(id);
(globalThis as any).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
(dom.window as any).ResizeObserver = (globalThis as any).ResizeObserver;

import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, vars?: any) => (vars?.defaultValue ? vars.defaultValue : key),
    lang: "ko",
  }),
}));
vi.mock("@/hooks/useReducedMotion", () => ({ useReducedMotion: () => true }));
vi.mock("@/hooks/useProductZoom", () => ({
  useProductZoom: () => ({ resetZoom: vi.fn(), isZoomed: false, committedScale: 1, wrapperProps: { style: {} } }),
}));
vi.mock("@radix-ui/react-dialog", async () => {
  const actual = await vi.importActual<any>("@radix-ui/react-dialog");
  return { ...actual, Portal: ({ children }: any) => <div data-testid="portal">{children}</div> };
});
vi.mock("@/lib/trpc", () => ({
  trpc: {
    pricingRules: { get: { useQuery: () => ({ data: { cards: [] }, isLoading: false }) } },
    growthRules: { public: { useQuery: () => ({ data: undefined, isLoading: false, isError: false }) } },
  },
}));
vi.mock("./useSceneAnchorOverrides", () => ({ useSceneAnchorOverrides: () => ({}) }));

import { ShowroomRealsceneView } from "./ShowroomRealsceneView";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

const models = [1, 2, 3].map((n) => ({
  id: `purifier-${n}`,
  name: `정수기 ${n}호`,
  category: "정수기",
  room: "kitchen",
  model: `CHP-000${n}`,
  monthlyFee: 10000 * n,
  image: `products/purifier-${n}.png`,
  variants: [],
}));

const appliance = { id: "purifier", name: "정수기", category: "정수기", room: "kitchen", icon: "" } as any;

function renderView(currentModelIndex: number, onToggleProduct: any, products: any[] = models) {
  return render(
    <ShowroomRealsceneView
      housingTypeId="apt84"
      currentAppliance={appliance}
      onSelectAppliance={vi.fn()}
      products={products as any}
      currentModelIndex={currentModelIndex}
      onModelIndexChange={vi.fn()}
      selectedIds={[]}
      onToggleProduct={onToggleProduct}
    />
  );
}

describe("CL-C1 항목 2: 화면에 보이는 모델이 그대로 담긴다", () => {
  it("같은 카테고리 모델 3개 중 2번째를 보고 담으면 2번째가 담긴다", () => {
    const onToggleProduct = vi.fn();
    const { container } = renderView(1, onToggleProduct);

    const cartBtn = container.querySelector(".capsule-cart-toggle-btn") as HTMLButtonElement;
    expect(cartBtn).toBeTruthy();
    expect(cartBtn.disabled).toBe(false);
    fireEvent.click(cartBtn);

    expect(onToggleProduct).toHaveBeenCalledTimes(1);
    expect(onToggleProduct.mock.calls[0][0].id).toBe("purifier-2");
  });

  it("모델시트에서 3번째를 골라 담으면 넘겨준 인자대로 3번째가 담긴다", () => {
    const onToggleProduct = vi.fn();
    const { container } = renderView(0, onToggleProduct);

    fireEvent.click(container.querySelector(".capsule-models-btn") as HTMLButtonElement);

    const thumb = Array.from(document.querySelectorAll("button")).find((b) =>
      (b.textContent || "").includes("정수기 3호")
    ) as HTMLButtonElement;
    expect(thumb).toBeTruthy();
    fireEvent.click(thumb);

    const addBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      (b.textContent || "").includes("showroom.sheet.add")
    ) as HTMLButtonElement;
    expect(addBtn).toBeTruthy();
    fireEvent.click(addBtn);

    expect(onToggleProduct).toHaveBeenCalledTimes(1);
    expect(onToggleProduct.mock.calls[0][0].id).toBe("purifier-3");
  });

  it("모델이 하나도 없으면 담기 버튼이 비활성이다", () => {
    const onToggleProduct = vi.fn();
    const { container } = renderView(0, onToggleProduct, []);

    const cartBtn = container.querySelector(".capsule-cart-toggle-btn") as HTMLButtonElement;
    expect(cartBtn.disabled).toBe(true);
    fireEvent.click(cartBtn);
    expect(onToggleProduct).not.toHaveBeenCalled();
  });
});
