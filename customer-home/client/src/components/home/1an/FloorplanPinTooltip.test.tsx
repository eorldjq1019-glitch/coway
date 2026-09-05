// @ts-ignore
import { JSDOM } from "../../../../../../partners-recruiting/node_modules/jsdom/lib/api.js";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).HTMLElement = dom.window.HTMLElement;
(globalThis as any).Element = dom.window.Element;
(globalThis as any).Node = dom.window.Node;
(globalThis as any).Event = dom.window.Event;
(globalThis as any).CustomEvent = dom.window.CustomEvent;
(globalThis as any).MouseEvent = dom.window.MouseEvent;
(globalThis as any).KeyboardEvent = dom.window.KeyboardEvent;

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, within, cleanup } from "@testing-library/react";
import { FloorplanPinTooltip } from "./FloorplanPinTooltip";
import { ScenePlacedProduct } from "./ScenePlacedProduct";
import type { SceneSlot } from "@shared/sceneSlots";
import type { ApplianceItem } from "@shared/floorplanPins";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

const screen = {
  getByRole: (role: any, options?: any) => within(document.body).getByRole(role, options),
  getByText: (text: string | RegExp) => within(document.body).getByText(text),
  queryByText: (text: string | RegExp) => within(document.body).queryByText(text),
};

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, fallback?: any) => {
      if (typeof fallback === "object" && fallback?.defaultValue) return fallback.defaultValue;
      if (typeof fallback === "string") return fallback;
      return key;
    },
  }),
}));

describe("FloorplanPinTooltip & ScenePlacedProduct Tooltip (FIX4)", () => {
  const mockSlot: SceneSlot = {
    id: "purifier",
    xPct: 50,
    yPct: 50,
    heightPct: 20,
    skewDeg: 0,
    zIndex: 10,
    floorShadowScale: 1,
    allow: ["purifier"],
  };
  const mockProduct: ApplianceItem = {
    id: "p1",
    name: "아이콘 정수기",
    category: "purifier",
    icon: "/icon.png",
    room: "kitchen",
  };

  it("1. FloorplanPinTooltip 컴포넌트가 표준 클래스명과 텍스트를 렌더링한다", () => {
    const { container } = render(<FloorplanPinTooltip label="테스트 툴팁" className="custom-class" />);
    expect(container.innerHTML).toContain("floorplan-pin-tooltip");
    expect(container.innerHTML).toContain("custom-class");
    expect(screen.getByText("테스트 툴팁")).toBeDefined();
  });

  it("2. ScenePlacedProduct 클릭(탭) 시 툴팁이 토글되어 나타난다", () => {
    render(<ScenePlacedProduct slot={mockSlot} product={mockProduct} />);

    expect(document.querySelector(".floorplan-pin-tooltip")).toBeNull();

    const productBtn = screen.getByRole("button", { name: /아이콘 정수기/ });
    fireEvent.click(productBtn);

    const tooltip = document.querySelector(".floorplan-pin-tooltip");
    expect(tooltip).not.toBeNull();
    expect(tooltip?.textContent?.trim().length).toBeGreaterThan(0);
  });

  it("3. ScenePlacedProduct 키보드(Enter) 입력 시 툴팁이 토글된다", () => {
    render(<ScenePlacedProduct slot={mockSlot} product={mockProduct} />);

    const productBtn = screen.getByRole("button", { name: /아이콘 정수기/ });
    fireEvent.keyDown(productBtn, { key: "Enter" });

    expect(document.querySelector(".floorplan-pin-tooltip")).not.toBeNull();
  });
});
