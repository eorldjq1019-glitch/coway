import fs from "fs";
import path from "path";
import { chromium } from "playwright";

const CUSTOMER_HOME_URL = "https://eorldjq1019-glitch-coway-4dsk.vercel.app";
const PARTNERS_URL = "https://eorldjq1019-glitch-coway-124d.vercel.app";

const TARGETS = [
  { name: "customer_home", route: "/", url: `${CUSTOMER_HOME_URL}/` },
  { name: "promo", route: "/promo", url: `${CUSTOMER_HOME_URL}/promo` },
  { name: "partners_home", route: "/", url: `${PARTNERS_URL}/` }
];

const VIEWPORTS = [
  { name: "375", width: 375, height: 812 },
  { name: "1280", width: 1280, height: 800 }
];

async function runToneCheck() {
  console.log("=== Starting Tone & Theme Verification (GO-LIVE CHECK 2) ===");
  const startTime = Date.now();

  const browser = await chromium.launch({ headless: true });
  const shotsDir = path.resolve(import.meta.dirname, "shots");
  if (!fs.existsSync(shotsDir)) fs.mkdirSync(shotsDir, { recursive: true });

  const results = [];

  for (const target of TARGETS) {
    for (const vp of VIEWPORTS) {
      console.log(`\nChecking Tone: ${target.name} (${target.route}) @ ${vp.name}px...`);

      // 1. Light mode
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();

      await page.goto(target.url, { waitUntil: "networkidle" });
      await page.waitForTimeout(2000);

      const lightFileName = `tone_${target.name}_light_${vp.name}.png`;
      const lightShotPath = path.join(shotsDir, lightFileName);
      await page.screenshot({ path: lightShotPath, fullPage: false });

      // Detect any residual green / navy styles in rendered DOM
      const lightColorCheck = await page.evaluate(() => {
        const bodyHtml = document.body.innerHTML;
        // Known legacy hex values for green/navy: #002b49, #001f3f, #1b365d, #005a9c, #00a86b, #10b981
        const matches = bodyHtml.match(/#(002b49|001f3f|1b365d|005a9c|00a86b|059669|10b981)/gi) || [];
        return { count: matches.length, matches: [...new Set(matches)] };
      });

      results.push({
        target: target.name,
        route: target.route,
        viewport: vp.name,
        theme: "light",
        shot: `shots/${lightFileName}`,
        colorIssues: lightColorCheck.matches,
        status: lightColorCheck.count === 0 ? "PASS" : "WARN"
      });

      // 2. Dark mode (click toggle)
      console.log(`Switching to Dark mode on ${target.name} @ ${vp.name}px...`);
      let toggleClicked = false;

      // Try multiple selectors for ThemeToggle
      const toggleSelectors = [
        "button[data-theme-toggle='true']",
        "button:has-text('다크 모드')",
        "button:has-text('Dark mode')",
        "header button:has-text('다크')",
        "footer button:has-text('다크')"
      ];

      for (const sel of toggleSelectors) {
        const btn = page.locator(sel).first();
        if (await btn.isVisible()) {
          await btn.click().catch(() => {});
          toggleClicked = true;
          break;
        }
      }

      if (!toggleClicked) {
        // Fallback: evaluate class addition on root element
        await page.evaluate(() => {
          document.documentElement.classList.add("dark");
          localStorage.setItem("coway-theme", "dark");
          localStorage.setItem("theme", "dark");
        });
      }

      await page.waitForTimeout(1500);

      const darkFileName = `tone_${target.name}_dark_${vp.name}.png`;
      const darkShotPath = path.join(shotsDir, darkFileName);
      await page.screenshot({ path: darkShotPath, fullPage: false });

      const darkColorCheck = await page.evaluate(() => {
        const bodyHtml = document.body.innerHTML;
        const matches = bodyHtml.match(/#(002b49|001f3f|1b365d|005a9c|00a86b|059669|10b981)/gi) || [];
        return { count: matches.length, matches: [...new Set(matches)] };
      });

      results.push({
        target: target.name,
        route: target.route,
        viewport: vp.name,
        theme: "dark",
        shot: `shots/${darkFileName}`,
        colorIssues: darkColorCheck.matches,
        status: darkColorCheck.count === 0 ? "PASS" : "WARN"
      });

      await context.close();
    }
  }

  await browser.close();

  const outputPath = path.resolve(import.meta.dirname, "tone.json");
  fs.writeFileSync(outputPath, JSON.stringify(results, null, 2), "utf8");
  console.log(`\n=== Tone Check Complete! Saved ${results.length} shots to ${outputPath} (Elapsed: ${Math.round((Date.now() - startTime) / 1000)}s) ===`);

  return results;
}

runToneCheck().catch((err) => {
  console.error("Fatal error in tone check:", err);
  process.exit(1);
});
