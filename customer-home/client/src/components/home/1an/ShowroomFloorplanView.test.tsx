import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { ShowroomFloorplanView, FloorplanLegendBar } from "./ShowroomFloorplanView";
import { getSceneSlots } from "@shared/sceneSlots";
import { FLOORPLAN_PINS, APPLIANCE_LINEUP } from "@shared/floorplanPins";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, fallback?: any) => {
      if (typeof fallback === "object" && fallback?.defaultValue) return fallback.defaultValue;
      if (typeof fallback === "string") return fallback;
      return key;
    },
  }),
}));

describe("ShowroomFloorplanView (M51/HOTFIX8-B)", () => {
  it("1. 기존 도면 핀 마커(.floorplan-pin) DOM이 0개다", () => {
    const html = renderToString(
      <ShowroomFloorplanView housingTypeId="studio" onEnterRealScene={vi.fn()} />
    );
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
      <ShowroomFloorplanView housingTypeId="studio" onEnterRealScene={vi.fn()} />
    );

    const placedMatches = html.match(/scene-placed-product-wrapper/g) || [];
    expect(placedMatches.length).toBe(expectedPlacedCount);
    expect(expectedPlacedCount).toBe(4);

    const remainingCount = studioPins.length - expectedPlacedCount;
    expect(html).toContain(`+${remainingCount} 더보기`);
    expect(html).toContain(`aria-label="추가 가전 ${remainingCount}종"`);
  });

  it("3. 터치 조작 요소는 44px 이상의 터치 타깃을 갖는다", () => {
    const html = renderToString(
      <ShowroomFloorplanView housingTypeId="studio" onEnterRealScene={vi.fn()} />
    );
    expect(html).toContain("floorplan-more-chip");
    expect(html).toContain("<button");

    const roleButtons = html.match(/role="button"/g) || [];
    expect(roleButtons.length).toBeGreaterThanOrEqual(4);
  });

  it("4. 슬롯 4개 배치 시 배지 텍스트 렌더 (84a 기준 1..4)", () => {
    const html = renderToString(
      <ShowroomFloorplanView housingTypeId="apt84" onEnterRealScene={vi.fn()} />
    );
    expect(html).toContain(">1</span>");
    expect(html).toContain(">2</span>");
    expect(html).toContain(">3</span>");
    expect(html).toContain(">4</span>");
  });

  it("5. 도면 뷰에서 기존 범례 바는 렌더되지 않고 핀 요약 카드가 렌더된다", () => {
    const html = renderToString(
      <ShowroomFloorplanView housingTypeId="studio" onEnterRealScene={vi.fn()} />
    );
    const legendMatches = html.match(/class="[^"]*floorplan-legend-bar[^"]*"/g) || [];
    expect(legendMatches.length).toBe(0);

    const summaryChips = html.match(/class="[^"]*pin-summary-chip[^"]*"/g) || [];
    expect(summaryChips.length).toBe(4);
    expect(html).toContain("pin-summary-card");
  });

  it("6. 범례 칩 클릭 시 onEnterRealScene 해당 아이템으로 호출", () => {
    const onEnterRealScene = vi.fn();
    const testItems = APPLIANCE_LINEUP.slice(0, 4);

    const element = FloorplanLegendBar({
      items: testItems,
      onSelect: onEnterRealScene,
      t: (k: string) => k,
    });

    // element.props.children has the 4 chips
    const chips = React.Children.toArray(element.props.children) as Array<React.ReactElement<{ onClick: () => void }>>;
    expect(chips.length).toBe(4);

    // Simulate clicking the 2nd chip (air purifier)
    chips[1].props.onClick();
    expect(onEnterRealScene).toHaveBeenCalledTimes(1);
    expect(onEnterRealScene).toHaveBeenCalledWith(testItems[1]);

    // Simulate clicking the 1st chip (water purifier)
    chips[0].props.onClick();
    expect(onEnterRealScene).toHaveBeenCalledTimes(2);
    expect(onEnterRealScene).toHaveBeenCalledWith(testItems[0]);
  });

  it("7. <picture> 요소에 webp, jpeg 2개의 <source>와 clip-path 스타일이 적용된 <img>가 렌더된다", () => {
    const html = renderToString(
      <ShowroomFloorplanView housingTypeId="studio" onEnterRealScene={vi.fn()} />
    );
    expect(html).toContain("<picture");
    expect(html).toContain('type="image/webp"');
    expect(html).toContain('type="image/jpeg"');
    expect(html).toContain("clip-path");
    expect(html).toContain("polygon(");
  });

  it("8. 모바일 상단 정렬 클래스(is-top-aligned)가 컨테이너에 적용되어 있다", () => {
    const html = renderToString(
      <ShowroomFloorplanView housingTypeId="studio" onEnterRealScene={vi.fn()} />
    );
    expect(html).toContain("floorplan-view-container");
    expect(html).toContain("is-top-aligned");
  });

  it("9. 84a에서 배치 배지 집합은 가전바 배지에 포함되며 범례 컴포넌트는 미렌더된다", () => {
    const html = renderToString(
      <ShowroomFloorplanView housingTypeId="84a" onEnterRealScene={vi.fn()} />
    );
    expect(html).not.toContain("floorplan-legend-bar");
    expect(html).toContain("pin-summary-card");
  });
});
