import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { ShowroomRealsceneView } from "./ShowroomRealsceneView";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, vars?: any) => {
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

describe("C6: ShowroomRealsceneView 사진별 앵커 및 고화질 렌더링 검증", () => {
  const dummyBidetProduct = {
    id: "b1",
    name: "룰루 비데",
    category: "bidet",
    monthlyFee: 24900,
    image: "products/bidet_white.png",
    variants: [{ id: "v1", colorName: "화이트", isDefault: true, imageUrl: "products/bidet_white.full.webp", thumbUrl: "products/bidet_white.thumb.webp" }],
  };

  const dummyInductionProduct = {
    id: "i1",
    name: "노블 인덕션",
    category: "induction",
    monthlyFee: 33900,
    image: "products/induction.png",
    variants: [{ id: "v2", colorName: "블랙", isDefault: true, imageUrl: "products/induction.full.webp", thumbUrl: "products/induction.thumb.webp" }],
  };

  it("1. studio-bidet: 앵커 centerX 77%, bottom (100 - 72 = 28%) 위치로 렌더링된다", () => {
    const html = renderToString(
      React.createElement(ShowroomRealsceneView, {
        housingTypeId: "studio",
        currentAppliance: { id: "bidet", name: "비데", category: "비데", room: "bathroom", icon: "" } as any,
        onSelectAppliance: vi.fn(),
        products: [dummyBidetProduct] as any,
        currentModelIndex: 0,
        onModelIndexChange: vi.fn(),
        selectedIds: [],
        onToggleProduct: vi.fn(),
      })
    );

    expect(html).toContain("left:77%");
    expect(html).toContain("bottom:28%");
    expect(html).toContain("transform:translateX(-50%)");
    expect(html).toContain("is-surface");
  });

  it("2. tworoom-induction: 앵커 centerX 60%, bottom (100 - 71 = 29%) 위치로 렌더링된다", () => {
    const html = renderToString(
      React.createElement(ShowroomRealsceneView, {
        housingTypeId: "tworoom",
        currentAppliance: { id: "induction", name: "인덕션", category: "인덕션", room: "kitchen", icon: "" } as any,
        onSelectAppliance: vi.fn(),
        products: [dummyInductionProduct] as any,
        currentModelIndex: 0,
        onModelIndexChange: vi.fn(),
        selectedIds: [],
        onToggleProduct: vi.fn(),
      })
    );

    expect(html).toContain("left:60%");
    expect(html).toContain("bottom:29%");
    expect(html).toContain("transform:translateX(-50%)");
    expect(html).toContain("is-surface");
  });

  it("3. 고해상도 원본 src(.full.webp) 및 async decoding 속성이 포함되고 srcSet은 배제된다", () => {
    const html = renderToString(
      React.createElement(ShowroomRealsceneView, {
        housingTypeId: "apt84",
        currentAppliance: { id: "bidet", name: "비데", category: "비데", room: "bathroom", icon: "" } as any,
        onSelectAppliance: vi.fn(),
        products: [dummyBidetProduct] as any,
        currentModelIndex: 0,
        onModelIndexChange: vi.fn(),
        selectedIds: [],
        onToggleProduct: vi.fn(),
      })
    );

    expect(html).toContain("products/bidet_white.full.webp");
    expect(html).not.toContain("400w");
    expect(html).not.toContain("1600w");
    expect(html).toContain('decoding="async"');
  });
});
