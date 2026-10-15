// customer-home/scripts/scrape-official-types.mjs
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import {
  parsePriceText,
  yearsLabelToMonths,
  careLabelToType,
} from "./officialPriceParse.mjs";
import {
  typeGroups,
  buildTypes,
} from "./officialTypeParse.mjs";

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
let inputPath = "c:/tmp/coway-scrape/result.json";
let outputPath = "c:/tmp/coway-scrape/official_types.json";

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

// Target: matched entries starting with "mf-"
const targetEntries = Object.entries(matchedProducts).filter(([id]) => id.startsWith("mf-"));
console.log(`Total matched products: ${Object.keys(matchedProducts).length}`);
console.log(`Target mf-* products: ${targetEntries.length}`);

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
  for (const [ourId, prod] of targetEntries) {
    count++;
    if (collectedResult.products && collectedResult.products[ourId]) {
      console.log(`[${count}/${targetEntries.length}] Skipping already processed: ${ourId}`);
      continue;
    }
    if (collectedResult.failed && collectedResult.failed.some((f) => f.id === ourId)) {
      console.log(`[${count}/${targetEntries.length}] Skipping previously failed: ${ourId}`);
      continue;
    }

    const prdno = prod.prdno;
    const url = prod.url || `https://www.coway.com/product/detail?prdno=${prdno}`;
    console.log(`\n[${count}/${targetEntries.length}] Processing ${ourId} (prdno: ${prdno}) -> ${url}`);

    const errors = [];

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

      // Fetch package/detail inside page
      let detailData = null;
      try {
        detailData = await page.evaluate(async (pNo) => {
          try {
            const res = await fetch(`/core/fproduct/package/detail/${pNo}?reRentalFlag=N`);
            return await res.json();
          } catch (e) {
            return { error: e.message };
          }
        }, prdno);
      } catch (err) {
        errors.push({ action: "fetch package detail", error: err.message });
      }

      const compProduct = detailData?.obj?.compProductList?.[0] || null;
      const availAttrcdList = compProduct?.availAttrcdList || [];
      const lpList = compProduct?.lpList || [];

      const groups = typeGroups(availAttrcdList);
      const types = buildTypes(lpList, groups);

      console.log(`  Groups: ${groups.map((g) => `${g.name}(${g.code})`).join(", ") || "none"}`);
      console.log(`  Types count: ${types.length}`);

      // If page has rental fee section, collect prices for each type
      if (hasRental) {
        for (const typeItem of types) {
          typeItem.prices = [];

          // 1. If type has specific labels, click them
          if (typeItem.typeLabel && groups.length > 0) {
            const labelParts = typeItem.typeLabel.split(" · ");
            for (let gIdx = 0; gIdx < groups.length; gIdx++) {
              const grp = groups[gIdx];
              const expectedText = labelParts[gIdx];
              if (!grp || !expectedText) continue;

              try {
                // Find radio with name 0_attr_<grp.code> and matching label
                const clicked = await page.evaluate(
                  ({ groupCode, labelText }) => {
                    const radios = Array.from(
                      document.querySelectorAll(`input[type="radio"][name="0_attr_${groupCode}"]`)
                    );
                    for (const r of radios) {
                      const lbl = document.querySelector(`label[for="${r.id}"]`);
                      if (lbl && lbl.innerText.trim() === labelText.trim()) {
                        lbl.click();
                        return true;
                      }
                    }
                    return false;
                  },
                  { groupCode: grp.code, labelText: expectedText }
                );

                if (!clicked) {
                  // Fallback: search any label in page matching the text
                  const altLoc = page.locator("label", { hasText: new RegExp(`^${expectedText}$`) });
                  if ((await altLoc.count()) > 0) {
                    await altLoc.first().click({ timeout: 3000 });
                  }
                }
                await page.waitForTimeout(300);
              } catch (err) {
                errors.push({
                  action: `click type label ${expectedText} in 0_attr_${grp.code}`,
                  error: err.message,
                });
              }
            }
          }

          // 2. Discover care types and period labels
          const careCandidates = await page.evaluate(() => {
            const radios = Array.from(
              document.querySelectorAll('input[type="radio"][name="0_usetp"]')
            );
            return radios.map((r) => {
              const lbl = document.querySelector(`label[for="${r.id}"]`);
              return { id: r.id, value: r.value, label: lbl ? lbl.innerText.trim() : "" };
            }).filter((c) => c.label);
          });

          const careList = careCandidates.length > 0 ? careCandidates : [{ id: null, value: null, label: "방문관리" }];

          for (const careObj of careList) {
            const careType = careLabelToType(careObj.label) || "visit";

            if (careObj.id) {
              try {
                await page.evaluate((id) => {
                  const lbl = document.querySelector(`label[for="${id}"]`);
                  if (lbl) lbl.click();
                }, careObj.id);
                await page.waitForTimeout(300);
              } catch (err) {
                errors.push({ action: `click care ${careObj.label}`, error: err.message });
              }
            }

            // Period radios under 0_usedutymonth
            const periodCandidates = await page.evaluate(() => {
              const radios = Array.from(
                document.querySelectorAll('input[type="radio"][name="0_usedutymonth"]')
              );
              return radios.map((r) => {
                const lbl = document.querySelector(`label[for="${r.id}"]`);
                return { id: r.id, value: r.value, label: lbl ? lbl.innerText.trim() : "" };
              }).filter((p) => p.label);
            });

            if (periodCandidates.length === 0) {
              // Try reading without period
              try {
                await page.waitForTimeout(700);
                const text = await page.evaluate(() => {
                  const idx = document.body.innerText.indexOf("예상 렌탈료");
                  return idx !== -1 ? document.body.innerText.slice(idx, idx + 300) : "";
                });
                const parsed = parsePriceText(text);
                const termMonths = null;
                if (termMonths !== null) {
                  typeItem.prices.push({
                    careType,
                    termMonths,
                    monthlyFee: parsed.monthlyFee,
                    baseFee: parsed.baseFee,
                    contractFee: parsed.contractFee,
                    promoFee: parsed.promoFee,
                    promoMonths: parsed.promoMonths,
                  });
                }
              } catch (err) {
                errors.push({ action: "read price without period", error: err.message });
              }
            } else {
              for (const pObj of periodCandidates) {
                const termMonths = yearsLabelToMonths(pObj.label);
                if (termMonths === null) {
                  continue; // termMonths null 제외
                }

                try {
                  await page.evaluate((id) => {
                    const lbl = document.querySelector(`label[for="${id}"]`);
                    if (lbl) lbl.click();
                  }, pObj.id);

                  await page.waitForTimeout(700);

                  const text = await page.evaluate(() => {
                    const idx = document.body.innerText.indexOf("예상 렌탈료");
                    return idx !== -1 ? document.body.innerText.slice(idx, idx + 300) : "";
                  });

                  const parsed = parsePriceText(text);
                  typeItem.prices.push({
                    careType,
                    termMonths,
                    monthlyFee: parsed.monthlyFee,
                    baseFee: parsed.baseFee,
                    contractFee: parsed.contractFee,
                    promoFee: parsed.promoFee,
                    promoMonths: parsed.promoMonths,
                  });
                } catch (err) {
                  errors.push({
                    action: `click period ${pObj.label}`,
                    error: err.message,
                  });
                }
              }
            }
          }
        }
      } else {
        for (const typeItem of types) {
          typeItem.prices = [];
        }
      }

      // 3. 사용설명서 수집: 타입마다 첫 optno 로 POST mnao/list
      const manualsMap = new Map();
      for (const typeItem of types) {
        const firstOptno = typeItem.optnos?.[0];
        if (firstOptno == null) continue;

        try {
          const manualRes = await page.evaluate(
            async ({ pNo, oNo }) => {
              return new Promise((resolve) => {
                if (window.$ && window.$.ajax) {
                  window.$.ajax({
                    type: "POST",
                    url: "/core/product/fmanual/mnao/list",
                    data: { prdno: pNo, optno: oNo },
                    dataType: "json",
                    success: (data) => resolve(data),
                    error: () => resolve(null),
                  });
                } else {
                  // Fallback fetch
                  fetch("/core/product/fmanual/mnao/list", {
                    method: "POST",
                    headers: { "Content-Type": "application/x-www-form-urlencoded" },
                    body: `prdno=${pNo}&optno=${oNo}`,
                  })
                    .then((r) => r.json())
                    .then((d) => resolve(d))
                    .catch(() => resolve(null));
                }
              });
            },
            { pNo: prdno, oNo: firstOptno }
          );

          const list = manualRes?.obj || [];
          for (const item of list) {
            if (item.exporefl === "Y" && item.attfileloc) {
              const rawTitle = item.attfile || item.modelnm || "사용설명서";
              // attfile 에서 확장자·앞 숫자 정리한 이름(그대로여도 됨)
              const cleanTitle = rawTitle.replace(/\.pdf$/i, "").replace(/^\d+\s*/, "").trim();
              manualsMap.set(item.attfileloc, {
                title: cleanTitle || rawTitle,
                url: item.attfileloc,
              });
            }
          }
        } catch (err) {
          errors.push({
            action: `fetch manual for optno ${firstOptno}`,
            error: err.message,
          });
        }
      }

      const manuals = Array.from(manualsMap.values());

      // Save product result
      collectedResult.products[ourId] = {
        prdno,
        url,
        types: types.map((t) => ({
          typeLabel: t.typeLabel,
          modelCodes: t.modelCodes,
          listFee: t.listFee,
          contractFee: t.contractFee,
          prices: t.prices,
        })),
        manuals,
        errors,
      };

      const pricesCount = types.reduce((acc, t) => acc + (t.prices?.length || 0), 0);
      console.log(`  Done: ${types.length} types, ${pricesCount} total prices, ${manuals.length} manuals`);
    } catch (err) {
      console.error(`  Failed product ${ourId}:`, err.message);
      collectedResult.failed.push({ id: ourId, reason: err.message });
    }

    saveProgress();

    // 2000ms delay between products
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  await browser.close();
  console.log("\nAll scraping completed!");
}

main().catch((err) => {
  console.error("Fatal scraper error:", err);
  process.exit(1);
});
