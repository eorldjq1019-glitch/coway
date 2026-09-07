import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { ScenePlacedProduct } from "./ScenePlacedProduct";
import type { SceneSlot } from "@shared/sceneSlots";
import type { ApplianceItem } from "@shared/floorplanPins";
import ko from "@/locales/ko.json";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, vars?: any) => {
      const dict: Record<string, string> = ko;
      const tmpl = dict[key] || vars?.defaultValue || key;
      if (!vars) return tmpl;
      return tmpl.replace(/\{(\w+)\}/g, (_: string, k: string) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
    },
  }),
}));

const mockSlot: SceneSlot = {
  id: "slot_test",
  xPct: 50,
  yPct: 50,
  heightPct: 20,
  skewDeg: -6,
  zIndex: 10,
  floorShadowScale: 1.0,
  allow: ["purifier"],
};

const mockProduct: ApplianceItem = {
  id: "purifier",
  name: "아이콘 정수기2",
  category: "정수기",
  icon: "/products/coway_purifier.png",
  room: "kitchen",
};

describe("ScenePlacedProduct (HOTFIX20-B)", () => {
  it("1. 누끼 img 및 바닥 그림자 없이 번호 배지만 렌더링한다", () => {
    const html = renderToString(
      React.createElement(ScenePlacedProduct, {
        slot: mockSlot,
        product: mockProduct,
        index: 1,
      })
    );
    expect(html).toContain("scene-placed-product-badge");
    expect(html).toContain(">1<");
    expect(html).not.toContain("scene-placed-product-img");
    expect(html).not.toContain("scene-product-shadow");
  });

  it("2. role=button, tabIndex=0, aria-label이 정상 설정된다", () => {
    const html = renderToString(
      React.createElement(ScenePlacedProduct, {
        slot: mockSlot,
        product: mockProduct,
        index: 2,
      })
    );
    expect(html).toContain("role=\"button\"");
    expect(html).toContain("tabindex=\"0\"");
    expect(html).toContain("aria-label=\"아이콘 정수기2 누끼 제품\"");
  });

  it("3. 바운스 및 하이라이트 활성화 시 해당 클래스가 적용된다", () => {
    const html = renderToString(
      React.createElement(ScenePlacedProduct, {
        slot: mockSlot,
        product: mockProduct,
        index: 3,
        isBouncing: true,
        isHighlighted: true,
      })
    );
    expect(html).toContain("is-highlighted");
    expect(html).toContain("is-bouncing");
  });

  it("4. slot 좌표(xPct, yPct) 및 zIndex가 인라인 스타일에 반영된다", () => {
    const html = renderToString(
      React.createElement(ScenePlacedProduct, {
        slot: { ...mockSlot, xPct: 65, yPct: 34, zIndex: 12 },
        product: mockProduct,
        index: 4,
      })
    );
    expect(html).toContain("left:65%");
    expect(html).toContain("top:34%");
    expect(html).toContain("z-index:12");
  });
});
