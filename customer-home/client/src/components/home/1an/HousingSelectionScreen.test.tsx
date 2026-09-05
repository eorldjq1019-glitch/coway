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
import { render, fireEvent, cleanup } from "@testing-library/react";
import { HousingSelectionScreen } from "./HousingSelectionScreen";

let mockStatus = "ready";
let mockProducts: any[] = [{ id: "p1", name: "정수기", status: "active" }];

vi.mock("@/hooks/useHomeProducts", () => ({
  useHomeProducts: () => ({
    products: mockProducts,
    status: mockStatus,
  }),
}));

import koDict from "@/locales/ko.json";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, fallback?: any) => {
      const dictVal = (koDict as Record<string, string>)[key];
      if (dictVal) return dictVal;
      if (typeof fallback === "object" && fallback?.defaultValue) return fallback.defaultValue;
      if (typeof fallback === "string") return fallback;
      return key;
    },
  }),
}));

vi.mock("../common/LanguageSelector", () => ({
  LanguageSelector: () => <div data-testid="lang-selector" />,
}));

vi.mock("../CareModeSelectionWidget", () => ({
  CareModeSelectionWidget: () => <div data-testid="care-mode-widget" />,
}));

afterEach(() => {
  cleanup();
  mockStatus = "ready";
  mockProducts = [{ id: "p1", name: "정수기", status: "active" }];
  document.body.innerHTML = "";
});

describe("M53-D: HousingSelectionScreen API 장애 시 우아한 폴백 검증", () => {
  it("1. useHomeProducts status가 error일 때 안내 배너가 표시되고 기본 카드가 렌더링된다", () => {
    mockStatus = "error";
    mockProducts = [];

    const handleSelect = vi.fn();
    const { container } = render(<HousingSelectionScreen onSelect={handleSelect} selectedId="apt84" />);

    const banner = container.querySelector('[role="status"]');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain("일부 맞춤 가전 정보를 불러오지 못했습니다");

    const cards = container.querySelectorAll(".housing-plan-card");
    expect(cards.length).toBe(3);
  });

  it("2. 주거 카드 클릭 시 onSelect 콜백이 해당 typeId로 호출된다", () => {
    mockStatus = "ready";
    const handleSelect = vi.fn();
    const { container } = render(<HousingSelectionScreen onSelect={handleSelect} selectedId="apt84" />);

    const cards = container.querySelectorAll(".housing-plan-card");
    expect(cards.length).toBe(3);

    // 첫 번째 카드 (studio) 클릭
    fireEvent.click(cards[0]);
    expect(handleSelect).toHaveBeenCalledWith("studio");
  });
});
