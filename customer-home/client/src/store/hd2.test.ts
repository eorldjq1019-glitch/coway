import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { cardThumb } from "./storeTypeOptions";
import { getDefaultHomeBenefits } from "./sections/HomeBenefitSection";

describe("HD2 tests", () => {
  const storeDir = path.resolve(__dirname);
  const clientDir = path.resolve(__dirname, "..");
  const indexCssPath = path.resolve(clientDir, "index.css");

  it("cardThumb이 variants 사진을 고름", () => {
    const p1 = {
      variants: [{ thumbUrl: "https://example.com/thumb.jpg", imageUrl: "https://example.com/img.jpg" }],
      imageUrl: "https://example.com/fallback.jpg",
    };
    expect(cardThumb(p1)).toBe("https://example.com/thumb.jpg");

    const p2 = {
      variants: [{ imageUrl: "https://example.com/v_img.jpg" }],
      imageUrl: "https://example.com/fallback.jpg",
    };
    expect(cardThumb(p2)).toBe("https://example.com/v_img.jpg");

    const p3 = {
      imageUrl: "https://example.com/fallback.jpg",
    };
    expect(cardThumb(p3)).toBe("https://example.com/fallback.jpg");
  });

  it("index.css에 prefers-reduced-motion 블록·.hd2-enter·.hd2-shimmer 존재", () => {
    const css = fs.readFileSync(indexCssPath, "utf8");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain(".hd2-enter");
    expect(css).toContain(".hd2-shimmer");
  });

  it("금지 패턴(linear-gradient·backdrop-filter·box-shadow 를 animation 안에서) 없음", () => {
    const css = fs.readFileSync(indexCssPath, "utf8");
    const hd2KeyframesRegex = /@keyframes\s+hd2-[^{]+\{[\s\S]*?\}\s*\}/g;
    const matches = css.match(hd2KeyframesRegex) || [];
    expect(matches.length).toBeGreaterThan(0);

    for (const kf of matches) {
      expect(kf).not.toContain("linear-gradient");
      expect(kf).not.toContain("backdrop-filter");
      expect(kf).not.toContain("box-shadow");
    }
  });

  it("기본값에서 01 혜택(부담 DOWN)이 꺼져 있음을 단언", () => {
    const defaults = getDefaultHomeBenefits();
    expect(defaults[0].enabled).toBe(false);
    expect(defaults[1].enabled).toBe(true);
    expect(defaults[2].enabled).toBe(true);
  });

  it("칩 클래스에 min-h-[44px] 와 aria-pressed", () => {
    const finderCode = fs.readFileSync(path.resolve(storeDir, "sections/HomeProductFinder.tsx"), "utf8");
    const quickConsultCode = fs.readFileSync(path.resolve(storeDir, "sections/HomeQuickConsult.tsx"), "utf8");

    expect(finderCode).toContain("min-h-[44px]");
    expect(finderCode).toContain("aria-pressed");

    expect(quickConsultCode).toContain("min-h-[44px]");
    expect(quickConsultCode).toContain("aria-pressed");
  });

  it("수정 파일들에 파트너스 없음", () => {
    const filesToCheck = [
      indexCssPath,
      path.resolve(storeDir, "sections/HomeProductFinder.tsx"),
      path.resolve(storeDir, "sections/HomeQuickConsult.tsx"),
      path.resolve(storeDir, "sections/HomeHeroSection.tsx"),
      path.resolve(storeDir, "sections/HomeBestSection.tsx"),
      path.resolve(storeDir, "sections/HomeReviewSection.tsx"),
      path.resolve(storeDir, "sections/HomeBenefitSection.tsx"),
      path.resolve(storeDir, "StoreConsultModal.tsx"),
    ];

    for (const f of filesToCheck) {
      const content = fs.readFileSync(f, "utf8");
      expect(content).not.toContain("파트너스");
    }
  });
});
