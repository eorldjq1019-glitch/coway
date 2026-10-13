// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).HTMLElement = dom.window.HTMLElement;
(globalThis as any).Element = dom.window.Element;
(globalThis as any).Node = dom.window.Node;

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { ProductBenefitStrip } from "./ProductBenefitStrip";

let mockData: any;
vi.mock("@/lib/trpc", () => ({
  trpc: { growthRules: { public: { useQuery: () => ({ data: mockData }) } } },
}));
vi.mock("@/hooks/useHomeProducts", () => ({
  useHomeProducts: () => ({ products: [{ id: "b", name: "공기청정기" }, { id: "c", name: "비데" }] }),
}));

afterEach(cleanup);

describe("ProductBenefitStrip", () => {
  it("대상 프로모션 → 띠 문구 표시", () => {
    mockData = { promotions: [{ id: "1", name: "번들", message: "10% 할인", productIds: [] }], combos: [] };
    const { container } = render(<ProductBenefitStrip productId="a" />);
    expect(container.textContent).toContain("10% 할인");
  });
  it("결합 규칙 → 관련 제품 이름 2개", () => {
    mockData = { promotions: [], combos: [{ id: "k", name: "k", message: "", productIds: ["a", "b", "c"] }] };
    const { container } = render(<ProductBenefitStrip productId="a" />);
    expect(container.textContent).toContain("함께 보면 좋은 제품");
    expect(container.textContent).toContain("공기청정기");
    expect(container.textContent).toContain("비데");
  });
  it("데이터 없음 → 빈 렌더", () => {
    mockData = undefined;
    const { container } = render(<ProductBenefitStrip productId="a" />);
    expect(container.innerHTML).toBe("");
  });
});
