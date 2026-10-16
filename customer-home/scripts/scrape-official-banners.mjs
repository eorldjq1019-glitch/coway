#!/usr/bin/env node
/**
 * customer-home/scripts/scrape-official-banners.mjs
 * 코웨이 공식몰 메인 행사 배너(hero) 및 제품 테마 배너(recommend) 수집 스크립트
 * PC와 모바일 뷰포트에서 각각 수집 후 매핑
 */

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import {
  extractLinkUrl,
  prdnoFromUrl,
  classifyBanner,
} from "./officialBanners.mjs";

const require = createRequire(import.meta.url);

// Locate playwright module
let playwrightModule = null;
try {
  playwrightModule = require("playwright");
} catch (e) {
  const fallbackPaths = [
    "C:/Users/cs376/AppData/Local/npm-cache/_npx/44b85dff014d9ceb/node_modules/playwright",
    "C:/tmp/of1/node_modules/playwright",
    "C:/tmp/of1/customer-home/node_modules/playwright",
    "C:/tmp/of5a/node_modules/playwright",
    "C:/tmp/of5a/customer-home/node_modules/playwright",
  ];
  for (const fp of fallbackPaths) {
    if (fs.existsSync(fp)) {
      try {
        playwrightModule = require(fp);
        break;
      } catch (err) {}
    }
  }
}

if (!playwrightModule) {
  console.error("Playwright module could not be found.");
  process.exit(1);
}

const { chromium } = playwrightModule;

// Parse CLI args
const args = process.argv.slice(2);
let resultJsonPath = "c:/tmp/coway-scrape/result.json";
let outputPath = "c:/tmp/coway-scrape/official_banners.json";

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--result" && args[i + 1]) {
    resultJsonPath = args[i + 1];
    i++;
  } else if (args[i] === "--out" && args[i + 1]) {
    outputPath = args[i + 1];
    i++;
  }
}

// 1. 역조회 맵 생성 (prdno -> ourProductId)
const prdnoToOurId = new Map();
if (fs.existsSync(resultJsonPath)) {
  try {
    const rawResult = JSON.parse(fs.readFileSync(resultJsonPath, "utf8"));
    const matched = rawResult.matched || {};
    for (const [ourId, info] of Object.entries(matched)) {
      if (info && info.prdno) {
        prdnoToOurId.set(Number(info.prdno), ourId);
      }
    }
    console.log(`[scrape-banners] Loaded ${prdnoToOurId.size} prdno mappings from result.json`);
  } catch (err) {
    console.warn(`[scrape-banners] Could not read ${resultJsonPath}: ${err.message}`);
  }
}

async function main() {
  console.log(`[scrape-banners] Launching browser...`);
  const browser = await chromium.launch({ headless: true });

  const banners = [];
  const excluded = [];
  const seenSrc = new Set();

  try {
    // 2. PC Context
    console.log(`[scrape-banners] Opening PC context (1440x900)...`);
    const pcContext = await browser.newContext({
      locale: "ko-KR",
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: {
        "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
      },
    });
    const pcPage = await pcContext.newPage();
    await pcPage.goto("https://www.coway.com", { waitUntil: "domcontentloaded", timeout: 45000 });
    await pcPage.waitForTimeout(4000);

    // PC Main Slides (.main_slide)
    const pcSlidesRaw = await pcPage.evaluate(() => {
      return Array.from(document.querySelectorAll(".main_slide img")).map((img) => {
        const a = img.closest("a");
        return { alt: img.alt, src: img.src, href: a ? a.getAttribute("href") : null };
      });
    });

    // PC Themes (.main_new or images with /themes/)
    const pcThemesRaw = await pcPage.evaluate(() => {
      return Array.from(document.querySelectorAll("img"))
        .filter((img) => img.src && img.src.includes("themes"))
        .map((img) => {
          const a = img.closest("a");
          return { alt: img.alt, src: img.src, href: a ? a.getAttribute("href") : null };
        });
    });

    await pcPage.close();
    await pcContext.close();

    // 1000ms delay between contexts
    await new Promise((r) => setTimeout(r, 1000));

    // 3. Mobile Context
    console.log(`[scrape-banners] Opening Mobile context (375x812)...`);
    const moContext = await browser.newContext({
      locale: "ko-KR",
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1",
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
      extraHTTPHeaders: {
        "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
      },
    });
    const moPage = await moContext.newPage();
    await moPage.goto("https://www.coway.com", { waitUntil: "domcontentloaded", timeout: 45000 });
    await moPage.waitForTimeout(4000);

    const moSlidesRaw = await moPage.evaluate(() => {
      return Array.from(document.querySelectorAll("img"))
        .filter((img) => img.src && img.src.includes("banner/main"))
        .map((img) => {
          const a = img.closest("a");
          return { alt: img.alt, src: img.src, href: a ? a.getAttribute("href") : null };
        });
    });

    await moPage.close();
    await moContext.close();

    // 4. 모바일 이미지 매핑 딕셔너리 구축 (클린 제목 또는 원본 번호 기준)
    // 예: alt "MO_메인_10월 패키지 혜택전" -> title "10월 패키지 혜택전"
    // src 예: .../2590_mblattimg_org.gif -> 2590
    const moSrcByTitle = new Map();
    const moSrcByNumber = new Map();
    for (const m of moSlidesRaw) {
      if (!m.src) continue;
      const cleanTitle = (m.alt || "").replace(/^(PC|MO|pc|mo)_메인_/, "").trim();
      if (cleanTitle) {
        moSrcByTitle.set(cleanTitle, m.src);
      }
      const numMatch = m.src.match(/\/(\d+)_[a-zA-Z0-9_]+attimg/);
      if (numMatch) {
        moSrcByNumber.set(numMatch[1], m.src);
      }
    }

    // 5. Hero 배너 처리
    let heroOrder = 0;
    for (const s of pcSlidesRaw) {
      if (!s.src || seenSrc.has(s.src)) continue;
      seenSrc.add(s.src);

      const officialLink = extractLinkUrl(s.href);
      const classified = classifyBanner({ alt: s.alt, linkUrl: officialLink, defaultKind: "hero" });

      if (!classified) {
        excluded.push({
          title: s.alt,
          reason: "키워드(사업자 라운지/코디매칭/파트너스/로그인) 또는 비제품/비이벤트 링크 제외",
        });
        continue;
      }

      const prdno = prdnoFromUrl(officialLink);
      const ourProductId = prdno ? prdnoToOurId.get(prdno) || null : null;

      // Extract rawNumber from src
      let rawNumber = null;
      const numMatch = s.src.match(/\/(\d+)_[a-zA-Z0-9_]+attimg/);
      if (numMatch) {
        rawNumber = numMatch[1];
      }

      // 모바일 이미지 짝짓기
      let mobileSrc = moSrcByTitle.get(classified.title) || null;
      if (!mobileSrc && rawNumber) {
        mobileSrc = moSrcByNumber.get(rawNumber) || null;
      }

      banners.push({
        kind: "hero",
        title: classified.title,
        pcSrc: s.src,
        mobileSrc,
        officialLink,
        prdno,
        ourProductId,
        rawNumber: rawNumber || String(heroOrder + 1),
        order: heroOrder++,
      });
    }

    // 6. Recommend 배너 처리 (테마 이미지)
    let recOrder = 0;
    for (const t of pcThemesRaw) {
      if (!t.src || seenSrc.has(t.src)) continue;
      seenSrc.add(t.src);

      const officialLink = extractLinkUrl(t.href);
      const classified = classifyBanner({ alt: t.alt, linkUrl: officialLink, defaultKind: "recommend" });

      if (!classified) {
        excluded.push({
          title: t.alt,
          reason: "키워드 제외 또는 빈 제목",
        });
        continue;
      }

      const prdno = prdnoFromUrl(officialLink);
      const ourProductId = prdno ? prdnoToOurId.get(prdno) || null : null;

      let rawNumber = null;
      const numMatch = t.src.match(/\/(\d+)_[a-zA-Z0-9_]+attimg/);
      if (numMatch) {
        rawNumber = numMatch[1];
      }

      banners.push({
        kind: "recommend",
        title: classified.title,
        pcSrc: t.src,
        mobileSrc: null, // 테마 이미지는 기본적으로 단일 이미지
        officialLink,
        prdno,
        ourProductId,
        rawNumber: rawNumber || String(recOrder + 1),
        order: recOrder++,
      });
    }

    console.log(`[scrape-banners] Collected total ${banners.length} banners (excluded ${excluded.length})`);
    const heroCount = banners.filter((b) => b.kind === "hero").length;
    const recCount = banners.filter((b) => b.kind === "recommend").length;
    const moCount = banners.filter((b) => b.kind === "hero" && b.mobileSrc).length;
    const linkedCount = banners.filter((b) => b.ourProductId).length;
    console.log(`[scrape-banners] Summary: hero=${heroCount}, recommend=${recCount}, mobileMapped=${moCount}, linkedOurProduct=${linkedCount}`);

    const result = {
      collectedAt: new Date().toISOString(),
      banners,
      excluded,
    };

    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, JSON.stringify(result, null, 2), "utf8");
    console.log(`[scrape-banners] Wrote result to ${outputPath}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(`[scrape-banners] Failed:`, err);
  process.exit(1);
});
