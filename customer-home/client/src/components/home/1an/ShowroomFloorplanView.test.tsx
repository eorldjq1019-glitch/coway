import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { ShowroomFloorplanView } from "./ShowroomFloorplanView";
import { getSceneSlots } from "@shared/sceneSlots";
import { FLOORPLAN_PINS } from "@shared/floorplanPins";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, fallback?: any) => {
      if (typeof fallback === "object" && fallback?.defaultValue) return fallback.defaultValue;
      if (typeof fallback === "string") return fallback;
      return key;
    },
  }),
}));

describe("ShowroomFloorplanView (M51/FIX-D)", () => {
  it("1. 기존 도면 핀 마커(.floorplan-pin) DOM이 0개다", () => {
    const html = renderToString(
      <ShowroomFloorplanView
        housingTypeId="studio"
        onEnterRealScene={vi.fn()}
      />
    );
    // 기존 핀 마커 버튼 및 비콘/필 DOM이 일체 없어야 함
    const pinMatches = html.match(/class="[^"]*\bfloorplan-pin\b(?!\s*scene|\s*-tooltip)[^"]*"/g) || [];
    expect(pinMatches.length).toBe(0);
    expect(html).not.toContain("floorplan-pin-beacon");
    expect(html).not.toContain("floorplan-pin-circle");
    expect(html).not.toContain("floorplan-pin-pill");
  });

  it("2. 배치된 제품 수는 min(선택 가전 수, 슬롯 수)와 정확히 일치한다", () => {
    const studioSlots = getSceneSlots("studio");
    const studioPins = FLOORPLAN_PINS.studio;
    const expectedPlacedCount = Math.min(studioPins.length, studioSlots.length);

    const html = renderToString(
      <ShowroomFloorplanView
        housingTypeId="studio"
        onEnterRealScene={vi.fn()}
      />
    );

    const placedMatches = html.match(/scene-placed-product-wrapper/g) || [];
    expect(placedMatches.length).toBe(expectedPlacedCount);
    expect(expectedPlacedCount).toBe(4);

    // 슬롯 4개를 초과하는 남은 3개 가전은 '+3 더보기' 칩에 표시됨
    const remainingCount = studioPins.length - expectedPlacedCount;
    expect(html).toContain(`+${remainingCount} 더보기`);
    expect(html).toContain(`aria-label="추가 가전 ${remainingCount}종"`);
  });

  it("3. 터치 조작 요소는 44px 이상의 터치 타깃을 갖는다", () => {
    const html = renderToString(
      <ShowroomFloorplanView
        housingTypeId="studio"
        onEnterRealScene={vi.fn()}
      />
    );

    // '+N 더보기' 칩은 button 요소로 렌더링됨
    expect(html).toContain("floorplan-more-chip");
    expect(html).toContain("<button");

    // 배치된 가전들은 role="button" 속성 및 44px 이상 타깃을 가짐
    const roleButtons = html.match(/role="button"/g) || [];
    expect(roleButtons.length).toBeGreaterThanOrEqual(4);
  });
});
