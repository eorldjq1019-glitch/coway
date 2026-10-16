import { describe, expect, it, vi } from "vitest";
import React from "react";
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

vi.mock("@/hooks/useGpuDetector", () => ({
  useGpuDetector: () => ({ isLowEndDevice: false }),
}));

vi.mock("./SceneImage", () => ({
  SceneImage: ({ alt }: any) => <img alt={alt} data-testid="scene-img" />,
}));
vi.mock("./useSceneAnchorOverrides", () => ({ useSceneAnchorOverrides: () => ({}) }));

import { renderToString } from "react-dom/server";

describe("M28: ShowroomRealsceneView 제품명 표시 검증 (ShowroomRealsceneView.name.test.tsx)", () => {
  const customProducts = [
    {
      id: "water-purifier-custom-id",
      name: "코웨이 아이콘 얼음정수기 리얼",
      category: "purifier",
      monthlyFee: 32900,
      image: "/assets/sample.png",
      variants: [{ id: "v1", colorName: "화이트" }],
    },
  ];

  it("1. Firestore 제품 id가 임의 문자열이어도 화면에 showroom.model. 키가 노출되지 않고 name이 표기된다", () => {
    const html = renderToString(
      React.createElement(ShowroomRealsceneView, {
        housingTypeId: "apt84",
        currentAppliance: { id: "purifier", name: "정수기", category: "purifier", room: "kitchen", icon: "/products/coway_purifier.png" } as any,
        onSelectAppliance: vi.fn(),
        products: customProducts as any,
        currentModelIndex: 0,
        onModelIndexChange: vi.fn(),
        selectedIds: [],
        onToggleProduct: vi.fn(),
      })
    );

    expect(html).toContain("코웨이 아이콘 얼음정수기 리얼");
    expect(html).not.toMatch(/showroom\.model\./);
  });
});
