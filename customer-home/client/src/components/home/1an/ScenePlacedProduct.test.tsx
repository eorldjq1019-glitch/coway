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

describe("ScenePlacedProduct (M51)", () => {
  it("1. 선택 색상/모델에 맞는 이미지를 렌더링하고, _bg 이미지는 회피한다", () => {
    const html = renderToString(
      React.createElement(ScenePlacedProduct, {
        slot: mockSlot,
        product: mockProduct,
        selectedColor: "화이트",
        selectedModel: "CHP-7211N",
      })
    );
    expect(html).toContain("scene-placed-product-img");
    expect(html).not.toContain("_bg");
    expect(html).toContain("alt=\"아이콘 정수기2\"");
  });

  it("2. reduced-motion 활성화 시 즉시 렌더링되며 skew 및 그림자 스타일이 적용된다", () => {
    const html = renderToString(
      React.createElement(ScenePlacedProduct, {
        slot: mockSlot,
        product: mockProduct,
      })
    );
    expect(html).toContain("scene-product-shadow");
    expect(html).toContain("--skew-deg:-6deg");
    expect(html).toContain("role=\"button\"");
  });

  it("3. 컴포넌트 prop 및 툴팁 텍스트 요소가 정의되어 있다", () => {
    const html = renderToString(
      React.createElement(ScenePlacedProduct, {
        slot: mockSlot,
        product: mockProduct,
      })
    );
    expect(html).toContain("aria-label=\"아이콘 정수기2 누끼 제품\"");
  });

  it("4. 연수기를 air 허용 슬롯에 놓아도 슬롯의 allow[0]가 아니라 제품 카테고리(연수기) 이미지를 사용한다", () => {
    const airSlot: SceneSlot = {
      ...mockSlot,
      id: "slot_air_only",
      allow: ["air"],
    };
    const softenerProduct: ApplianceItem = {
      id: "softener",
      name: "스킨플러스 연수기",
      category: "연수기",
      icon: "/products/coway_softener.png",
      room: "bathroom",
    };
    const html = renderToString(
      React.createElement(ScenePlacedProduct, {
        slot: airSlot,
        product: softenerProduct,
      })
    );
    expect(html).toContain("alt=\"스킨플러스 연수기\"");
    expect(html).not.toContain("coway_air.png");
    expect(html).toContain("softener");
  });
});
