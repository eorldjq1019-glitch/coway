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

    const baseline = {
      "backdrop-blur": [],
      "animate-pulse": [
        "client/src/components/home/1an/EmptyCatalogNotice.tsx", // 로딩 중에만 보이는 자리
      ],
      "linear-gradient": [],
    };

    expect(occurrences["backdrop-blur"].sort()).toEqual(baseline["backdrop-blur"].sort());
    expect(occurrences["animate-pulse"].sort()).toEqual(baseline["animate-pulse"].sort());
    expect(occurrences["linear-gradient"].sort()).toEqual(baseline["linear-gradient"].sort());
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
});
