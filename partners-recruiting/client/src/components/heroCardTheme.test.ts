import { describe, it, expect } from "vitest";
import {
  HERO_CARD_THEMES,
  getHeroCardTheme,
  getContrastRatio,
  getCardBackground,
  HERO_CARD_HIGHLIGHT,
  HERO_CARD_SHADOW,
  HERO_PRODUCT_IMAGE_FILTER,
  HERO_PHOTO_OVERLAY_GRADIENT,
  HERO_LABEL_BG,
} from "./heroCardTheme";

describe("heroCardTheme (6-color card theme & contrast spec)", () => {
  it("정확히 6개의 고정 테마가 정의되어 있다", () => {
    expect(HERO_CARD_THEMES).toHaveLength(6);
  });

  it("인덱스 0~5의 테마 이름이 sky, mint, peach, lavender, lemon, rose 와 일치한다", () => {
    const expectedNames = ["sky", "mint", "peach", "lavender", "lemon", "rose"];
    HERO_CARD_THEMES.forEach((theme, idx) => {
      expect(theme.idx).toBe(idx);
      expect(theme.name).toBe(expectedNames[idx]);
    });
  });

  it("모든 테마의 라벨색이 흰 배경(#ffffff) 대비 4.5:1 이상의 명도 대비를 만족한다", () => {
    HERO_CARD_THEMES.forEach((theme) => {
      const contrast = getContrastRatio(theme.labelColor, "#ffffff");
      expect(contrast).toBeGreaterThanOrEqual(4.5);
    });
  });

  it("getHeroCardTheme가 정상 인덱스 및 범위를 벗어난 인덱스에 대해 올바르게 동작한다", () => {
    expect(getHeroCardTheme(0).name).toBe("sky");
    expect(getHeroCardTheme(3).name).toBe("lavender");
    expect(getHeroCardTheme(5).name).toBe("rose");
    expect(getHeroCardTheme(99).name).toBe("sky"); // 기본값 0
  });

  it("getCardBackground가 상단 우측 radial 하이라이트와 135도 선형 그라디언트를 모두 포함한다", () => {
    const bg0 = getCardBackground(0);
    expect(bg0).toContain(HERO_CARD_HIGHLIGHT);
    expect(bg0).toContain("linear-gradient(135deg, #e6f4ff, #c9e6ff)");
  });

  it("공통 스타일 상수들이 명세대로 선언되어 있다", () => {
    expect(HERO_CARD_SHADOW).toBe("0 8px 20px -12px rgba(8,48,76,.25)");
    expect(HERO_PRODUCT_IMAGE_FILTER).toBe("drop-shadow(0 10px 12px rgba(8,48,76,.18))");
    expect(HERO_PHOTO_OVERLAY_GRADIENT).toBe("linear-gradient(transparent, rgba(8,48,76,.65))");
    expect(HERO_LABEL_BG).toBe("rgba(255, 255, 255, 0.7)");
  });
});
