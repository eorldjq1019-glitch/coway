import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { FloorplanPinTooltip } from "./FloorplanPinTooltip";
import { ScenePlacedProduct } from "./ScenePlacedProduct";
import type { SceneSlot } from "@shared/sceneSlots";
import type { ApplianceItem } from "@shared/floorplanPins";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, fallback?: any) => {
      if (typeof fallback === "object" && fallback?.defaultValue) return fallback.defaultValue;
      if (typeof fallback === "string") return fallback;
      return key;
    },
  }),
}));

describe("FloorplanPinTooltip Component Reuse (FIX2-D)", () => {
  it("1. FloorplanPinTooltip 컴포넌트가 표준 클래스명과 텍스트를 렌더링한다", () => {
    const html = renderToString(<FloorplanPinTooltip label="테스트 툴팁" className="custom-class" />);
    expect(html).toContain("floorplan-pin-tooltip");
    expect(html).toContain("custom-class");
    expect(html).toContain("테스트 툴팁");
  });

  it("2. ScenePlacedProduct에서 FloorplanPinTooltip이 렌더링된다", () => {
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
    const html = renderToString(
      <ScenePlacedProduct
        slot={mockSlot}
        product={mockProduct}
        initialShowTooltip={true}
      />
    );
    expect(html).toContain("floorplan-pin-tooltip");
  });

  it("3. ScenePlacedProduct와 동일한 클래스 구성을 FloorplanPinTooltip으로 렌더링한다", () => {
    const tooltipHtml = renderToString(
      <FloorplanPinTooltip label="아이콘 정수기2" className="scene-product-tooltip" />
    );
    expect(tooltipHtml).toContain("floorplan-pin-tooltip scene-product-tooltip");
    expect(tooltipHtml).toContain("아이콘 정수기2");
  });
});
