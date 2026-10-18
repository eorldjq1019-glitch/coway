import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("HD2B tests", () => {
  const storeDir = path.resolve(__dirname);
  const clientDir = path.resolve(__dirname, "..");
  const homeComponentsDir = path.resolve(clientDir, "components/home");
  const customerHomeDir = path.resolve(clientDir, "../..");

  it("HomeBestSection 소스에서 useState/useRef/useCallback 이 첫 return ( 보다 앞", () => {
    const code = fs.readFileSync(path.resolve(storeDir, "sections/HomeBestSection.tsx"), "utf8");
    const firstReturnIdx = code.indexOf("return (");
    expect(firstReturnIdx).toBeGreaterThan(0);

    const useStateIdx = code.indexOf("const [bestIndex, setBestIndex] = useState");
    const useRefIdx = code.indexOf("const bestTrackRef = useRef");
    const useCallbackIdx = code.indexOf("const handleBestScroll = useCallback");

    expect(useStateIdx).toBeGreaterThan(0);
    expect(useRefIdx).toBeGreaterThan(0);
    expect(useCallbackIdx).toBeGreaterThan(0);

    expect(useStateIdx).toBeLessThan(firstReturnIdx);
    expect(useRefIdx).toBeLessThan(firstReturnIdx);
    expect(useCallbackIdx).toBeLessThan(firstReturnIdx);
  });

  it("useSheetFocusTrap 에 Escape·Tab 순환·defaultPrevented·[open] deps 및 StoreConsultModal aria-pressed·44px", () => {
    const trapCode = fs.readFileSync(path.resolve(storeDir, "useSheetFocusTrap.ts"), "utf8");
    expect(trapCode).toContain('"Escape"');
    expect(trapCode).toContain('"Tab"');
    expect(trapCode).toContain("shiftKey");
    expect(trapCode).toContain("defaultPrevented");
    expect(trapCode).toContain("[open]");

    const modalCode = fs.readFileSync(path.resolve(storeDir, "StoreConsultModal.tsx"), "utf8");
    expect(modalCode).toContain("focus()");
    expect(modalCode).toContain("aria-pressed");
    expect(modalCode).toContain("min-h-[44px]");
    expect(modalCode).toContain("w-11 h-11 min-w-[44px] min-h-[44px]");
  });

  it("HomeHeroSection·ReferralBanner 에 backdrop-blur·animate-pulse 없음", () => {
    const hero = fs.readFileSync(path.resolve(storeDir, "sections/HomeHeroSection.tsx"), "utf8");
    const ref = fs.readFileSync(path.resolve(homeComponentsDir, "ReferralBanner.tsx"), "utf8");

    expect(hero).not.toContain("backdrop-blur");
    expect(hero).not.toContain("animate-pulse");
    expect(ref).not.toContain("backdrop-blur");
    expect(ref).not.toContain("animate-pulse");
  });

  it("ReferralBanner·상점 문구에 파트너스·특별 혜택 자동 적용 없음", () => {
    const ref = fs.readFileSync(path.resolve(homeComponentsDir, "ReferralBanner.tsx"), "utf8");
    const storeTexts = fs.readFileSync(path.resolve(storeDir, "storeTexts.ts"), "utf8");
    const topTexts = fs.readFileSync(path.resolve(storeDir, "sections/homeTopTexts.ts"), "utf8");
    const bottomTexts = fs.readFileSync(path.resolve(storeDir, "sections/homeBottomTexts.ts"), "utf8");

    for (const content of [ref, storeTexts, topTexts, bottomTexts]) {
      expect(content).not.toContain("파트너스");
      expect(content).not.toContain("특별 혜택 자동 적용");
    }
  });

  it("상점 화면 전체(client/src/store/**/*.tsx + components/home/*.tsx) 에 backdrop-blur·animate-pulse·linear-gradient 신규 0", () => {
    function walk(dir: string): string[] {
      let list: string[] = [];
      if (!fs.existsSync(dir)) return list;
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) list.push(...walk(full));
        else if (ent.isFile() && ent.name.endsWith(".tsx") && !ent.name.includes(".test.")) {
          list.push(full);
        }
      }
      return list;
    }

    const files = [...walk(storeDir), ...walk(homeComponentsDir)];
    const occurrences: Record<string, string[]> = {
      "backdrop-blur": [],
      "animate-pulse": [],
      "linear-gradient": [],
      "bg-gradient-to": [],
      "radial-gradient": [],
      "animate-spin": [],
      "animate-bounce": [],
      "animate-ping": [],
    };

    for (const f of files) {
      const c = fs.readFileSync(f, "utf8");
      const norm = path.relative(customerHomeDir, f).replace(/\\/g, "/");
      for (const pat of Object.keys(occurrences)) {
        if (c.includes(pat)) {
          occurrences[pat].push(norm);
        }
      }
    }

    const baseline: Record<string, string[]> = {
      "backdrop-blur": [],
      "animate-pulse": [
        "client/src/components/home/1an/EmptyCatalogNotice.tsx", // 로딩 중에만 보이는 자리
      ],
      "linear-gradient": [],
      "bg-gradient-to": [
        "client/src/store/product/ProductTabs.tsx", // 더보기 가림 — 기능
      ],
      "radial-gradient": [],
      "animate-spin": [],
      "animate-bounce": [],
      "animate-ping": [],
    };

    for (const pat of Object.keys(occurrences)) {
      expect(occurrences[pat].sort(), `금지 패턴 '${pat}' 위반`).toEqual(baseline[pat].sort());
    }
  });

  it("BundleUpsellChip 글자 대비 WCAG 4.5:1 이상 및 index.css 토큰 연동 검증", () => {
    const cssPath = path.resolve(clientDir, "index.css");
    const cssContent = fs.readFileSync(cssPath, "utf8");

    const rootMatch = cssContent.match(/:root\s*\{([\s\S]*?)\}/);
    const darkMatch = cssContent.match(/\.dark\s*\{([\s\S]*?)\}/);
    expect(rootMatch).toBeDefined();
    expect(darkMatch).toBeDefined();
    if (!rootMatch || !darkMatch) throw new Error("root or dark css block not found");

    const rootCss = rootMatch[1];
    const darkCss = darkMatch[1];

    const lightAccentOrange = rootCss.match(/--accent-orange:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const lightBackground = rootCss.match(/--background:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const lightText = rootCss.match(/--accent-orange-text:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const darkAccentOrange = darkCss.match(/--accent-orange:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const darkBackground = darkCss.match(/--background:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const darkText = darkCss.match(/--accent-orange-text:\s*(#[0-9a-fA-F]{6})/)?.[1];

    expect(lightAccentOrange).toBe("#ea580c");
    expect(lightBackground).toBe("#ffffff");
    expect(lightText).toBe("#9a3412");
    expect(darkAccentOrange).toBe("#f97316");
    expect(darkBackground).toBe("#0a0a0a");
    expect(darkText).toBe("#fb923c");

    if (!lightAccentOrange || !lightBackground || !lightText || !darkAccentOrange || !darkBackground || !darkText) {
      throw new Error("Missing required color tokens");
    }

    const parseHex = (hex: string): [number, number, number] => {
      const num = parseInt(hex.slice(1), 16);
      return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
    };
    const mixSrgb = (c1: [number, number, number], w1: number, c2: [number, number, number], w2: number): [number, number, number] => [
      (c1[0] * w1 + c2[0] * w2) / (w1 + w2),
      (c1[1] * w1 + c2[1] * w2) / (w1 + w2),
      (c1[2] * w1 + c2[2] * w2) / (w1 + w2),
    ];
    const srgbToLinear = (c: number) => {
      const norm = c / 255;
      return norm <= 0.04045 ? norm / 12.92 : Math.pow((norm + 0.055) / 1.055, 2.4);
    };
    const relativeLuminance = (rgb: [number, number, number]) => 0.2126 * srgbToLinear(rgb[0]) + 0.7152 * srgbToLinear(rgb[1]) + 0.0722 * srgbToLinear(rgb[2]);
    const contrastRatio = (hex1: string, rgb2: [number, number, number]) => {
      const l1 = relativeLuminance(parseHex(hex1)), l2 = relativeLuminance(rgb2);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    const lightBgRgb = mixSrgb(parseHex(lightAccentOrange), 12, parseHex(lightBackground), 88);
    expect(contrastRatio(lightText, lightBgRgb)).toBeGreaterThanOrEqual(4.5);

    const darkBgRgb = mixSrgb(parseHex(darkAccentOrange), 12, parseHex(darkBackground), 88);
    expect(contrastRatio(darkText, darkBgRgb)).toBeGreaterThanOrEqual(4.5);

    const lightBadgeBgRgb = mixSrgb(parseHex(lightAccentOrange), 25, lightBgRgb, 75);
    const lightBadgeContrast = contrastRatio(lightText, lightBadgeBgRgb);
    expect(lightBadgeContrast).toBeGreaterThanOrEqual(4.5);
    expect(Math.round(lightBadgeContrast * 10) / 10).toBe(4.8);

    const darkBadgeBgRgb = mixSrgb(parseHex(darkAccentOrange), 25, darkBgRgb, 75);
    const darkBadgeContrast = contrastRatio(darkText, darkBadgeBgRgb);
    expect(darkBadgeContrast).toBeGreaterThanOrEqual(4.5);
    expect(Math.round(darkBadgeContrast * 10) / 10).toBe(5.0);

    const chipPath = path.resolve(homeComponentsDir, "1an/BundleUpsellChip.tsx");
    const chipCode = fs.readFileSync(chipPath, "utf8");
    expect(chipCode).toContain("text-[var(--accent-orange-text)]");
    expect(chipCode).not.toContain("text-slate-300");
  });

  it("HomeProductFinder·HomeBestCard 사진에 로딩 반짝임 및 onError 오류 대체", () => {
    const finder = fs.readFileSync(path.resolve(storeDir, "sections/HomeProductFinder.tsx"), "utf8");
    const bestCard = fs.readFileSync(path.resolve(storeDir, "sections/HomeBestCard.tsx"), "utf8");

    expect(finder).toContain("onError");
    expect(finder).toContain("hd2-shimmer");
    expect(bestCard).toContain("onError");
    expect(bestCard).toContain("hd2-shimmer");
    expect(bestCard).toContain("aspect-square");
  });

  it("PRA1: StoreProductCard 제휴카드 할인가 노출 조건(전월 실적 minSpend) 필수 및 조건 없으면 할인가 미노출", () => {
    const cardCode = fs.readFileSync(path.resolve(storeDir, "StoreProductCard.tsx"), "utf8");
    expect(cardCode).toContain('cardBest && typeof cardBest.minSpend === "number" && cardBest.minSpend > 0 && (');
    expect(cardCode).toContain("제휴카드 전월");
    expect(cardCode).toContain("이상 사용 시");
    expect(cardCode).toContain("<PriceDisclosureLine");
  });
});
