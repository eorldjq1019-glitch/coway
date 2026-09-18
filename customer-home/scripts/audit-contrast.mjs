import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
let baseUrl = "http://localhost:3002";
const urlArgIdx = args.indexOf("--url");
if (urlArgIdx !== -1 && args[urlArgIdx + 1]) {
  baseUrl = args[urlArgIdx + 1];
}

const auditSrcPath = path.join(__dirname, "contrastAudit.browser.js");
const auditSrc = fs.readFileSync(auditSrcPath, "utf-8");

const VIEWPORTS = [
  { name: "375x812", width: 375, height: 812 },
  { name: "1280x800", width: 1280, height: 800 },
];

async function toggleTheme(page, targetMode) {
  const isCurrentlyDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
  const shouldToggle = (targetMode === "dark" && !isCurrentlyDark) || (targetMode === "light" && isCurrentlyDark);
  if (shouldToggle) {
    const btn = page.locator("[data-theme-toggle]").first();
    if (await btn.count() > 0) {
      await btn.click();
      await page.waitForTimeout(300);
    }
  }
}

async function runAuditOnPage(page, tag) {
  return await page.evaluate(`(${auditSrc})(${JSON.stringify(tag)})`);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const allResults = [];
  const shotsDir = path.join(baseDir, "shots");
  fs.mkdirSync(shotsDir, { recursive: true });

  try {
    for (const vp of VIEWPORTS) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });

      // (a) / 주거 선택
      await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 15000 });
      await page.waitForSelector(".housing-plan-card", { timeout: 10000 });
      await page.waitForTimeout(500);

      for (const mode of ["light", "dark"]) {
        await toggleTheme(page, mode);
        const tag = `housing-${mode}-${vp.name}`;
        const res = await runAuditOnPage(page, tag);
        allResults.push(res);
        await page.screenshot({ path: path.join(shotsDir, `housing_${mode}_${vp.width}.png`) });
      }

      // (b) 첫 주거 버튼 클릭 -> 평면도
      const firstCard = page.locator(".housing-plan-card").first();
      await firstCard.click();
      await page.waitForSelector(".view-toggle-btn", { timeout: 10000 });
      await page.waitForTimeout(600);

      for (const mode of ["dark", "light"]) {
        await toggleTheme(page, mode);
        const tag = `floorplan-${mode}-${vp.name}`;
        const res = await runAuditOnPage(page, tag);
        allResults.push(res);
        await page.screenshot({ path: path.join(shotsDir, `floorplan_${mode}_${vp.width}.png`) });
      }

      // (c) 헤더 실사 뷰 버튼 클릭 -> 실사
      const viewToggle = page.locator(".view-toggle-btn").first();
      await viewToggle.click();
      await page.waitForTimeout(800);

      for (const mode of ["light", "dark"]) {
        await toggleTheme(page, mode);
        const tag = `realscene-${mode}-${vp.name}`;
        const res = await runAuditOnPage(page, tag);
        allResults.push(res);
        await page.screenshot({ path: path.join(shotsDir, `realscene_${mode}_${vp.width}.png`) });
      }

      // (d) /promo
      await page.goto(`${baseUrl}/promo`, { waitUntil: "domcontentloaded", timeout: 15000 });
      await page.waitForTimeout(600);

      for (const mode of ["light", "dark"]) {
        await toggleTheme(page, mode);
        const tag = `promo-${mode}-${vp.name}`;
        const res = await runAuditOnPage(page, tag);
        allResults.push(res);
        await page.screenshot({ path: path.join(shotsDir, `promo_${mode}_${vp.width}.png`) });
      }

      await page.close();
    }
  } finally {
    await browser.close();
  }

  const outDir = path.join(__dirname, "out");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, "contrast-audit.json");
  fs.writeFileSync(outFile, JSON.stringify(allResults, null, 2), "utf-8");

  let totalViolations = 0;
  const flatViolations = [];
  for (const r of allResults) {
    totalViolations += r.n;
    if (r.out && r.out.length > 0) {
      for (const item of r.out) {
        flatViolations.push({ screen: r.tag, mode: r.mode, ...item });
      }
    }
  }

  console.log("\n============================================================");
  console.log("🎨  [런타임 색 대비 스윕] 결과 보고 (WCAG 2.x Contrast Audit)");
  console.log("============================================================\n");
  console.log(`총 검사 화면 세션: ${allResults.length}개`);
  console.log(`총 대비 위반 건수: ${totalViolations}건\n`);

  if (totalViolations > 0) {
    console.error("❌ 색 대비 위반 목록 (상위 20건):");
    console.table(
      flatViolations.slice(0, 20).map((v) => ({
        화면: v.screen,
        선택자: v.cls ? v.cls.slice(0, 30) : "",
        텍스트: v.t ? v.t.slice(0, 18) : "",
        글자색: v.fg,
        배경색: v.bg,
        대비: `${v.ratio}:1`,
      }))
    );
    process.exit(1);
  } else {
    console.log("✅ 모든 화면(주거선택, 평면도, 실사, 프로모) 라이트/다크 전수 대비 0 위반 통과!");
    process.exit(0);
  }
}

main().catch((err) => {
  console.error("❌ audit-contrast 실행 오류:", err);
  process.exit(1);
});
