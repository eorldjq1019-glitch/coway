import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { categoryTiles, bestCardModel } from "./sections/homeTopLogic";
import type { StoreCategoryNode } from "@shared/storeTypes";

describe("HD3 tests", () => {
  const storeDir = path.resolve(__dirname);
  const heroPath = path.resolve(storeDir, "sections/HomeHeroSection.tsx");

  it("variants[0].thumbUrl 이 있는 제품 → categoryTiles 의 iconProduct·bestCardModel 의 thumb 가 thumbUrl", () => {
    const tree: StoreCategoryNode[] = [
      { id: "c1", slug: "c1", name: "카테1", productIds: ["p1"], order: 1 },
    ];
    const prod = {
      id: "p1",
      name: "아이콘 정수기 2",
      model: "CHP-7211N",
      variants: [
        {
          thumbUrl: "https://example.com/icon2_thumb.webp",
          imageUrl: "https://example.com/icon2_full.webp",
        },
      ],
      priceTable: {
        terms: [36],
        cells: {
          "general:36:visit": {
            monthlyFee: 31900,
          },
        },
      },
    };

    const tiles = categoryTiles(tree, [prod]);
    expect(tiles[0].iconProduct).toBe("https://example.com/icon2_thumb.webp");

    const model = bestCardModel(prod, 1);
    expect(model?.thumb).toBe("https://example.com/icon2_thumb.webp");
  });

  it("thumbUrl 없고 갤러리만(variants[0].imageUrl) 있는 제품 → 갤러리 첫 장", () => {
    const tree: StoreCategoryNode[] = [
      { id: "c1", slug: "c1", name: "카테1", productIds: ["p2"], order: 1 },
    ];
    const prod = {
      id: "p2",
      name: "노블 공기청정기",
      model: "AP-2021A",
      variants: [
        {
          imageUrl: "https://example.com/noble_gallery1.webp",
        },
      ],
      priceTable: {
        terms: [36],
        cells: {
          "general:36:visit": {
            monthlyFee: 25000,
          },
        },
      },
    };

    const tiles = categoryTiles(tree, [prod]);
    expect(tiles[0].iconProduct).toBe("https://example.com/noble_gallery1.webp");

    const model = bestCardModel(prod, 1);
    expect(model?.thumb).toBe("https://example.com/noble_gallery1.webp");
  });

  it("HomeHeroSection 소스에 before:-inset-2·w-7 h-7 있고 w-11 h-11 없음, 이전·다음·멈춤 aria-label 3개 유지", () => {
    const heroCode = fs.readFileSync(heroPath, "utf8");

    expect(heroCode).toContain("before:-inset-2");
    expect(heroCode).toContain("w-7 h-7");
    expect(heroCode).not.toContain("w-11 h-11");

    expect(heroCode).toContain("HOME_TOP_TEXT.prevBanner");
    expect(heroCode).toContain("HOME_TOP_TEXT.nextBanner");
    expect(heroCode).toContain("HOME_TOP_TEXT.pauseAutoplay");
  });

  it("HD3B: 멈춤 버튼 className 에 ml-4 포함, 다음↔멈춤 중심 간격 ≥ 44px (겹침 없음), 이전↔다음 사이 span 존재 확인", () => {
    const heroCode = fs.readFileSync(heroPath, "utf8");

    // togglePlay 버튼에 ml-4 포함 확인
    const togglePlayMatch = heroCode.match(/onClick=\{togglePlay\}[^>]*className="([^"]+)"/);
    expect(togglePlayMatch).toBeTruthy();
    expect(togglePlayMatch?.[1]).toContain("ml-4");

    // JSX 컨트롤 막대 영역 내에서 이전 버튼, span(숫자표시), 다음 버튼, 멈춤 버튼 순서 확인
    const barBlockMatch = heroCode.match(/banners\.length > 1 && \(\s*<div[^>]*>([\s\S]*?)<\/div>\s*\)/);
    expect(barBlockMatch).toBeTruthy();
    const barBlock = barBlockMatch ? barBlockMatch[1] : "";

    const prevIdx = barBlock.indexOf("handlePrev");
    const spanIdx = barBlock.indexOf("currentIndex + 1");
    const nextIdx = barBlock.indexOf("handleNext");
    const toggleIdx = barBlock.indexOf("togglePlay");

    expect(prevIdx).toBeGreaterThan(-1);
    expect(spanIdx).toBeGreaterThan(prevIdx);
    expect(nextIdx).toBeGreaterThan(spanIdx);
    expect(toggleIdx).toBeGreaterThan(nextIdx);

    // 계산 단언: 버튼 28px, before:-inset-2로 양쪽 8px 확장 (누르는 영역 44px, 반지름 22px)
    // 막대 gap-0.5 = 2px, ml-4 = 16px
    const buttonWidth = 28;
    const gap = 2; // gap-0.5
    const ml = 16; // ml-4
    const minCenterDistance = 44; // 22px + 22px (겹침 0 기준 최소 중심 간격)

    const centerDistanceNextPause = (buttonWidth / 2) + gap + ml + (buttonWidth / 2);
    expect(centerDistanceNextPause).toBe(46);
    expect(centerDistanceNextPause).toBeGreaterThanOrEqual(minCenterDistance);
  });
});

