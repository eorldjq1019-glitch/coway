import { describe, expect, it, vi } from "vitest";
import React from "react";
import fs from "node:fs";
import path from "node:path";
import { renderToString } from "react-dom/server";
import { ShowroomRealsceneView } from "./ShowroomRealsceneView";
import { resolveRoomBackground, getFloorLine, resolveProductSceneImage } from "./realsceneTypes";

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

describe("C4-A: ShowroomRealsceneView 실사 뷰 방 배경 합성 및 완성 컷 분리 검증", () => {
  const dummyCompositeProduct = {
    id: "purifier-1",
    name: "아이콘 정수기 2",
    category: "purifier",
    monthlyFee: 31900,
    image: "products/purifier_white.png",
    variants: [{ id: "v1", colorName: "화이트", isDefault: true }],
  };

  const dummyCompletedProduct = {
    id: "purifier-2",
    name: "노블 정수기",
    category: "purifier",
    monthlyFee: 38900,
    image: "products/purifier_noble.png",
    variants: [{ id: "v2", colorName: "실버", isDefault: true }],
    sceneImages: {
      v2: {
        apt84: "/assets/completed_noble_apt84.webp",
      },
    },
  };

  it("1. 합성 모드: sceneImages가 없으면 .realscene-room-bg 배경 레이어와 누끼 레이어가 렌더링된다", () => {
    const html = renderToString(
      React.createElement(ShowroomRealsceneView, {
        housingTypeId: "apt84",
        currentAppliance: { id: "purifier", name: "정수기", category: "정수기", room: "kitchen", icon: "" } as any,
        onSelectAppliance: vi.fn(),
        products: [dummyCompositeProduct] as any,
        currentModelIndex: 0,
        onModelIndexChange: vi.fn(),
        selectedIds: [],
        onToggleProduct: vi.fn(),
      })
    );

    expect(html).toContain("realscene-room-bg");
    expect(html).toContain("/assets/rooms/apt84-purifier.webp");
    expect(html).toContain("realscene-product-img");
    expect(html).toContain("realscene-floor-shadow");
  });

  it("2. 완성 컷 모드: sceneImages가 등록되어 있으면 .realscene-room-bg 배경 레이어와 바닥 그림자가 렌더링되지 않는다", () => {
    const html = renderToString(
      React.createElement(ShowroomRealsceneView, {
        housingTypeId: "apt84",
        currentAppliance: { id: "purifier", name: "정수기", category: "정수기", room: "kitchen", icon: "" } as any,
        onSelectAppliance: vi.fn(),
        products: [dummyCompletedProduct] as any,
        currentModelIndex: 0,
        onModelIndexChange: vi.fn(),
        selectedIds: [],
        onToggleProduct: vi.fn(),
      })
    );

    expect(html).not.toContain("realscene-room-bg");
    expect(html).not.toContain("realscene-floor-shadow");
    expect(html).toContain("realscene-completed-scene-img");
    expect(html).toContain("/assets/completed_noble_apt84.webp");
  });

  it("3. aircon 가전에서는 바닥 그림자가 렌더링되지 않는다", () => {
    const airconProduct = {
      id: "aircon-1",
      name: "코웨이 에어컨",
      category: "aircon",
      monthlyFee: 45000,
      image: "products/aircon.png",
      variants: [],
    };
    const html = renderToString(
      React.createElement(ShowroomRealsceneView, {
        housingTypeId: "studio",
        currentAppliance: { id: "aircon", name: "에어컨", category: "aircon", room: "living", icon: "" } as any,
        onSelectAppliance: vi.fn(),
        products: [airconProduct] as any,
        currentModelIndex: 0,
        onModelIndexChange: vi.fn(),
        selectedIds: [],
        onToggleProduct: vi.fn(),
      })
    );

    expect(html).toContain("/assets/rooms/studio-aircon.webp");
    expect(html).not.toContain("realscene-floor-shadow");
  });

  it("4. ShowroomRealsceneView.tsx 소스에 인덕션 특례(CUP-30KS) 코드가 존재하지 않는다 (grep 0)", () => {
    const src = fs.readFileSync(path.resolve(__dirname, "ShowroomRealsceneView.tsx"), "utf-8");
    expect(src).not.toContain("CUP-30KS");
  });

  it("5. resolveRoomBackground: 주거형 및 카테고리/슬러그 매핑 및 투룸 스탠드형/폴백 검증", () => {
    const bg1 = resolveRoomBackground("studio", "purifier");
    expect(bg1.src).toBe("/assets/rooms/studio-purifier.webp");
    expect(bg1.srcSet).toContain("studio-purifier-1x.webp 1x");

    const bg2 = resolveRoomBackground("84a", "induction");
    expect(bg2.src).toBe("/assets/rooms/apt84-induction.webp");

    const bg3 = resolveRoomBackground("tworoom", "purifier", "p3");
    expect(bg3.src).toBe("/assets/rooms/tworoom-purifier-stand.webp");

    const bgFallback = resolveRoomBackground("tworoom", "unknown-slug" as any);
    expect(bgFallback.src).toBe("/assets/rooms/apt84-purifier.webp");
  });

  it("6. getFloorLine: 카테고리별 floorLine 정확성 검증", () => {
    expect(getFloorLine("purifier")).toBe(0.78);
    expect(getFloorLine("air")).toBe(0.78);
    expect(getFloorLine("induction")).toBe(0.66);
    expect(getFloorLine("bidet")).toBe(0.72);
    expect(getFloorLine("softener")).toBe(0.66);
    expect(getFloorLine("humidifier")).toBe(0.60);
    expect(getFloorLine("food-waste")).toBe(0.62);
    expect(getFloorLine("aircon")).toBe(0.35);
  });
});
