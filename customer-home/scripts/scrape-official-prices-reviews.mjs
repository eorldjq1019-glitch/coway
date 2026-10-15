// C:/tmp/of1/customer-home/scripts/scrape-official-prices-reviews.mjs
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import {
  parsePriceText,
  yearsLabelToMonths,
  careLabelToType,
  toIsoFromSeconds,
} from "./officialPriceParse.mjs";

const require = createRequire(import.meta.url);

// Locate playwright module
let playwrightModule = null;
try {
  playwrightModule = require("playwright");
} catch (e) {
  // Search common fallback locations
  const fallbackPaths = [
    "C:/Users/cs376/AppData/Local/npm-cache/_npx/44b85dff014d9ceb/node_modules/playwright",
    "C:/tmp/of1/node_modules/playwright",
    "C:/tmp/of1/customer-home/node_modules/playwright",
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
let inputPath = "c:/tmp/coway-scrape/result.json";
let outputPath = "c:/tmp/coway-scrape/official_prices_reviews.json";

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--input" && args[i + 1]) {
    inputPath = args[i + 1];
    i++;
  } else if (args[i] === "--out" && args[i + 1]) {
    outputPath = args[i + 1];
    i++;
  }
}

const progressPath = outputPath.replace(/\.json$/i, ".progress.json");

// Ensure output directories exist
fs.mkdirSync(path.dirname(outputPath), { recursive: true });

// Read input result.json
if (!fs.existsSync(inputPath)) {
  console.error(`Input file not found: ${inputPath}`);
  process.exit(1);
}

const inputData = JSON.parse(fs.readFileSync(inputPath, "utf8"));
const matchedProducts = inputData.matched || {};
const productEntries = Object.entries(matchedProducts); // [ [id, productObj], ... ]
console.log(`Total matched products: ${productEntries.length}`);

// Load existing progress or initialize
let collectedResult = {
  collectedAt: new Date().toISOString(),
  source: "https://www.coway.com",
  products: {},
  failed: [],
};

if (fs.existsSync(progressPath)) {
  try {
    const rawProgress = fs.readFileSync(progressPath, "utf8");
    collectedResult = JSON.parse(rawProgress);
    console.log(
      `Resumed from progress. Already processed: ${Object.keys(collectedResult.products || {}).length} products, failed: ${(collectedResult.failed || []).length}`
    );
  } catch (err) {
    console.warn("Could not read progress file, starting fresh:", err.message);
  }
}

function saveProgress() {
  collectedResult.collectedAt = new Date().toISOString();
  fs.writeFileSync(progressPath, JSON.stringify(collectedResult, null, 2), "utf8");
  fs.writeFileSync(outputPath, JSON.stringify(collectedResult, null, 2), "utf8");
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
  });

  const context = await browser.newContext({
    locale: "ko-KR",
    userAgent: "Mozilla/5.0 (compatible; CowayGoodlifeAgency-CatalogSync/1.0)",
    extraHTTPHeaders: {
      "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
    },
  });

  const page = await context.newPage();

  let count = 0;
  for (const [ourId, prod] of productEntries) {
    count++;
    // Check if already completed
    if (collectedResult.products && collectedResult.products[ourId]) {
      console.log(`[${count}/${productEntries.length}] Skipping already processed: ${ourId}`);
      continue;
    }
    // Check if in failed
    if (collectedResult.failed && collectedResult.failed.some((f) => f.id === ourId)) {
      console.log(`[${count}/${productEntries.length}] Skipping previously failed: ${ourId}`);
      continue;
    }

    const prdno = prod.prdno;
    const url = prod.url || `https://www.coway.com/product/detail?prdno=${prdno}`;
    console.log(`\n[${count}/${productEntries.length}] Processing ${ourId} (prdno: ${prdno}) -> ${url}`);

    const prices = [];
    const skipped = [];
    const errors = [];
    let reviewSummary = { avg: null, count: 0 };
    const reviews = [];

    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });

      // Close language or warning popups if present
      try {
        const confirmBtn = page.locator(".layerWrap.open button, .pop_wrap.open button", {
          hasText: /Confirm|확인/,
        });
        if ((await confirmBtn.count()) > 0) {
          await confirmBtn.first().click({ timeout: 1000 }).catch(() => {});
        }
      } catch (err) {}

      // Wait up to 15s for "예상 렌탈료"
      let hasRental = true;
      try {
        await page.waitForFunction(
          () => document.body && document.body.innerText.includes("예상 렌탈료"),
          { timeout: 15000 }
        );
      } catch (err) {
        hasRental = false;
        console.log(`  "예상 렌탈료" not found within 15s for ${ourId}`);
      }

      if (hasRental) {
        // Find care and period labels
        const allLabels = await page.evaluate(() => {
          return Array.from(document.querySelectorAll("label")).map((l) => l.innerText.trim());
        });

        const careCandidates = ["자가관리", "방문관리"].filter((c) => allLabels.includes(c));
        const careList = careCandidates.length > 0 ? careCandidates : [null]; // null => fallback to visit

        const periodCandidates = Array.from(
          new Set(allLabels.filter((l) => /^\d+년$/.test(l)))
        );
        // Sort periods in descending order (e.g., 7년, 6년, 5년, 3년)
        periodCandidates.sort((a, b) => parseInt(b, 10) - parseInt(a, 10));

        for (const careLabel of careList) {
          const careType = careLabel ? careLabelToType(careLabel) : "visit";

          if (careLabel) {
            try {
              const careLoc = page.locator("label", { hasText: new RegExp(`^${careLabel}$`) });
              if ((await careLoc.count()) > 0) {
                await careLoc.first().click({ timeout: 5000 });
              }
            } catch (err) {
              errors.push({ action: `click careLabel: ${careLabel}`, error: err.message });
              continue;
            }
          }

          if (periodCandidates.length === 0) {
            // No period labels, try parsing directly once
            try {
              await page.waitForTimeout(700);
              const text = await page.evaluate(() => {
                const idx = document.body.innerText.indexOf("예상 렌탈료");
                return idx !== -1 ? document.body.innerText.slice(idx, idx + 300) : "";
              });
              const parsed = parsePriceText(text);
              prices.push({
                careType,
                careLabel: careLabel || "방문관리",
                termMonths: null,
                monthlyFee: parsed.monthlyFee,
                baseFee: parsed.baseFee,
                contractFee: parsed.contractFee,
                promoFee: parsed.promoFee,
                promoMonths: parsed.promoMonths,
              });
            } catch (err) {
              errors.push({ action: "read price without period", error: err.message });
            }
          } else {
            for (const pLabel of periodCandidates) {
              const termMonths = yearsLabelToMonths(pLabel);
              if (!termMonths) {
                skipped.push({ careType, careLabel, periodLabel: pLabel, reason: "invalid termMonths" });
                continue;
              }

              try {
                const pLoc = page.locator("label", { hasText: new RegExp(`^${pLabel}$`) });
                if ((await pLoc.count()) > 0) {
                  await pLoc.first().click({ timeout: 5000 });
                } else {
                  errors.push({ action: `find periodLabel: ${pLabel}`, error: "locator not found" });
                  continue;
                }

                await page.waitForTimeout(700);

                const text = await page.evaluate(() => {
                  const idx = document.body.innerText.indexOf("예상 렌탈료");
                  return idx !== -1 ? document.body.innerText.slice(idx, idx + 300) : "";
                });

                const parsed = parsePriceText(text);
                prices.push({
                  careType,
                  careLabel: careLabel || "방문관리",
                  termMonths,
                  monthlyFee: parsed.monthlyFee,
                  baseFee: parsed.baseFee,
                  contractFee: parsed.contractFee,
                  promoFee: parsed.promoFee,
                  promoMonths: parsed.promoMonths,
                });
              } catch (err) {
                errors.push({ action: `click periodLabel: ${pLabel}`, error: err.message });
              }
            }
          }
        }
      }

      // Review fetch
      try {
        const reviewData = await page.evaluate(async (pNo) => {
          const xsrf = (document.cookie.match(/(^|;\s*)XSRF-TOKEN=([^;]*)/) || [])[2];
          const headers = {
            "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
            accept: "application/json",
            ...(xsrf ? { "x-xsrf-token": decodeURIComponent(xsrf) } : {}),
          };

          let bestReviews = null;
          try {
            const resRev = await fetch("/core/fcommunity/review", {
              method: "POST",
              headers,
              body: `pageSize=10&pageNumber=1&sortkey=BEST&prdno=${pNo}&orderbestfl=Y`,
            });
            bestReviews = await resRev.json();
          } catch (e) {
            bestReviews = { error: e.message };
          }

          let avgData = null;
          try {
            const resAvg = await fetch(`/core/fcommunity/review/avgncnt?prdno=${pNo}`);
            avgData = await resAvg.json();
          } catch (e) {
            avgData = { error: e.message };
          }

          return { bestReviews, avgData };
        }, prdno);

        if (reviewData.avgData?.obj) {
          reviewSummary = {
            avg: reviewData.avgData.obj.scor ?? null,
            count: reviewData.avgData.obj.cnt ?? 0,
          };
        }

        const rawList = reviewData.bestReviews?.obj?.content || [];
        for (const item of rawList) {
          if (item.exporefl === "Y") {
            reviews.push({
              rvno: item.rvno,
              rating: item.scor,
              title: (item.rvttl || "").trim(),
              body: (item.rvcnt || "").replace(/\r\n/g, "\n").trim(),
              authorMasked: item.custname,
              createdAt: toIsoFromSeconds(item.regdate),
              option: [item.attrcd1, item.attrcd2].filter(Boolean).join(" / "),
            });
            if (reviews.length >= 10) break;
          }
        }
      } catch (err) {
        errors.push({ action: "fetch reviews", error: err.message });
      }

      collectedResult.products[ourId] = {
        prdno,
        url,
        prices,
        skipped,
        reviewSummary,
        reviews,
        errors,
      };

      console.log(`  Done: ${prices.length} prices, ${reviews.length} reviews (avg ${reviewSummary.avg})`);
    } catch (err) {
      console.error(`  Failed product ${ourId}:`, err.message);
      collectedResult.failed.push({ id: ourId, reason: err.message });
    }

    // Save intermediate progress
    saveProgress();

    // 제품 사이 2000ms 대기
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  await browser.close();
  console.log("\nAll scraping completed!");
}

main().catch((err) => {
  console.error("Fatal scraper error:", err);
  process.exit(1);
});
