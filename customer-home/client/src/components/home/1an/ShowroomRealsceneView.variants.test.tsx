import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { ShowroomRealsceneView } from "./ShowroomRealsceneView";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, vars?: any) => {
      if (key === "showroom.price.inquiry" || key === "common.priceInquiry") return "가격 문의";
      if (key.startsWith("showroom.product.monthlyFee")) return `월 ${vars?.fee || 0}원`;
      return key;
    },
    lang: "ko",
  }),
}));

vi.mock("@/hooks/useReducedMotion", () => ({
  useReducedMotion: () => false,
}));

vi.mock("@/hooks/useProductZoom", () => ({
  useProductZoom: () => ({
    scale: 1,
    pan: { x: 0, y: 0 },
    resetZoom: vi.fn(),
    isZoomed: false,
    wrapperProps: { style: {} },
  }),
}));

vi.mock("./useSceneAnchorOverrides", () => ({ useSceneAnchorOverrides: () => ({}) }));

describe("C4-D: ShowroomRealsceneView variants 및 null 가격 표시 검증", () => {
  const dummyProductWithVariants = {
    id: "style-1",
    name: "의류청정기 에어드레서",
    category: "의류청정기",
    monthlyFee: null,
    image: "products/style_default.png",
    variants: [
      { id: "v-w", modelCode: "DF-60T-W", colorName: "화이트", thumbUrl: "https://r2.coway.test/style-white.webp" },
      { id: "v-b", modelCode: "DF-60T-B", colorName: "블랙", thumbUrl: "https://r2.coway.test/style-black.webp" },
    ],
  };

  it("1. variants가 있는 경우 realscene-variants-bar와 색상 칩들이 렌더링된다", () => {
    const html = renderToString(
      React.createElement(ShowroomRealsceneView, {
        housingTypeId: "apt84",
        currentAppliance: { id: "style", name: "의류청정기", category: "의류청정기", room: "bedroom", icon: "" } as any,
        onSelectAppliance: vi.fn(),
        products: [dummyProductWithVariants] as any,
        currentModelIndex: 0,
        onModelIndexChange: vi.fn(),
        selectedIds: [],
        onToggleProduct: vi.fn(),
      })
    );

    expect(html).toContain("realscene-variants-bar");
    expect(html).toContain("화이트");
    expect(html).toContain("블랙");
    expect(html).toContain("https://r2.coway.test/style-white.webp");
  });

  it("2. monthlyFee가 null인 경우 '가격 문의' 텍스트가 캡슐에 표시된다", () => {
    const html = renderToString(
      React.createElement(ShowroomRealsceneView, {
        housingTypeId: "apt84",
        currentAppliance: { id: "style", name: "의류청정기", category: "의류청정기", room: "bedroom", icon: "" } as any,
        onSelectAppliance: vi.fn(),
        products: [dummyProductWithVariants] as any,
        currentModelIndex: 0,
        onModelIndexChange: vi.fn(),
        selectedIds: [],
        onToggleProduct: vi.fn(),
      })
    );

    expect(html).toContain("capsule-price");
    expect(html).toContain("가격 문의");
  });
});
