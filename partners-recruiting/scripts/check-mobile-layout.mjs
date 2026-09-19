import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const baseDir = path.resolve(__dirname, "..");
const outDir = path.join(baseDir, "_prod_batches/mobile-layout");
fs.mkdirSync(outDir, { recursive: true });

function loadPlaywright() {
  const candidates = [path.join(baseDir, "package.json"), path.join(baseDir, "../package.json"), "C:/Users/cs376/안티그래비티/코웨이/package.json"];
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      try {
        const pw = createRequire("file:///" + c.replace(/\\/g, "/"))("playwright");
        if (pw?.chromium) return pw;
      } catch {}
    }
  }
  throw new Error("Playwright not found");
}

const { chromium } = loadPlaywright();
const args = process.argv.slice(2);
let base = "http://localhost:3011/";
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--base" && args[i + 1]) { base = args[i + 1]; i++; }
  else if (args[i]?.startsWith("--base=")) { base = args[i].split("=")[1]; }
}
if (!base.endsWith("/")) base += "/";

const VIEWPORTS = [
  { w: 360, opts: { viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36 KAKAOTALK" } },
  { w: 375, opts: { viewport: { width: 375, height: 812 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK" } },
  { w: 1280, opts: { viewport: { width: 1280, height: 900 }, isMobile: false } },
];

async function runAudit() {
  const browser = await chromium.launch();
  const summary = {};
  let anyFailed = false;

  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext(vp.opts);
    const page = await ctx.newPage();
    const consoleErrors = [];
    page.on("pageerror", (e) => consoleErrors.push(String(e.message).slice(0, 140)));
    page.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("/api/trpc/")) consoleErrors.push(m.text().slice(0, 140));
    });

    await page.goto(base, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(2000);
    const scrollTotal = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < scrollTotal; y += 500) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await page.waitForTimeout(100);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);

    const audit = await page.evaluate((targetW) => {
      const vw = window.innerWidth, scrollW = document.documentElement.scrollWidth;
      const isClipped = (el) => {
        let p = el.parentElement;
        while (p && p !== document.documentElement && p !== document.body) {
          const s = getComputedStyle(p);
          if (/clip|hidden/.test(s.overflowX || "") || /clip|hidden/.test(s.overflow || "")) return true;
          p = p.parentElement;
        }
        return false;
      };
      const overElements = [...document.querySelectorAll("body *")].filter((el) => {
        const r = el.getBoundingClientRect(), s = getComputedStyle(el);
        if (s.display === "none" || s.visibility === "hidden" || r.width === 0 || r.height === 0) return false;
        return r.right > vw + 2 && !isClipped(el);
      }).map((el) => ({ tag: el.tagName, cls: (el.className || "").toString().slice(0, 40), right: Math.round(el.getBoundingClientRect().right) }));
      const f1Pass = targetW >= 1280 ? true : (vw === targetW && scrollW <= targetW && overElements.length === 0);

      const h = [...document.querySelectorAll("h1,h2,h3,p,span,div")].find(
        (e) => e.children.length === 0 && /평균\s*[\d,]+원/.test(e.textContent || "") && e.getBoundingClientRect().height > 18
      );
      let f2Pass = false, f2Data = null;
      if (h) {
        const hr = h.getBoundingClientRect();
        let curr = h, textZ = 0;
        while (curr && curr !== document.body) {
          const z = parseInt(getComputedStyle(curr).zIndex, 10);
          if (!isNaN(z)) { textZ = z; break; }
          curr = curr.parentElement;
        }
        const notClipped = h.scrollWidth <= h.clientWidth + 2;
        const overlaps = [...document.querySelectorAll("img, svg")].filter((el) => {
          if (getComputedStyle(el).position !== "absolute") return false;
          if ((parseInt(getComputedStyle(el).zIndex, 10) || 0) < textZ) return false;
          const r = el.getBoundingClientRect();
          return r.left < hr.right && r.right > hr.left && r.top < hr.bottom && r.bottom > hr.top;
        }).map((el) => ({ tag: el.tagName, z: getComputedStyle(el).zIndex }));
        f2Pass = overlaps.length === 0 && notClipped;
        f2Data = { text: h.textContent.trim(), textZ, notClipped, overlapsCount: overlaps.length, overlaps };
      }

      const bar = document.querySelector('[aria-label="상담 신청 빠른 실행"]') ||
        [...document.querySelectorAll("div")].find((e) => getComputedStyle(e).position === "fixed" && e.textContent.includes("상담 신청"));
      let f3Pass = true, f3Data = null;
      if (bar) {
        const barR = bar.getBoundingClientRect(), barZ = parseInt(getComputedStyle(bar).zIndex, 10) || 0;
        const higherOverlaps = [...document.querySelectorAll("body *")].filter((el) => {
          if (bar.contains(el) || el.contains(bar) || el === bar) return false;
          if ((parseInt(getComputedStyle(el).zIndex, 10) || 0) < barZ) return false;
          const r = el.getBoundingClientRect();
          return r.width > 10 && r.height > 10 && r.left < barR.right && r.right > barR.left && r.top < barR.bottom && r.bottom > barR.top;
        }).map((el) => ({ tag: el.tagName, z: getComputedStyle(el).zIndex }));

        window.scrollTo(0, document.documentElement.scrollHeight);
        const footerLinks = [...document.querySelectorAll("footer a, footer button, .footer-links a, .footer-links button")].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
        });
        const lastEl = footerLinks[footerLinks.length - 1];
        let lastElClear = true;
        if (lastEl) {
          const lr = lastEl.getBoundingClientRect();
          lastElClear = !(lr.left < barR.right && lr.right > barR.left && lr.top < barR.bottom && lr.bottom > barR.top);
        }
        f3Pass = higherOverlaps.length === 0 && lastElClear && barZ >= 50;
        f3Data = { barZ, higherOverlapsCount: higherOverlaps.length, lastElClear };
      }

      return { vw, scrollW, f1: { pass: f1Pass, overElements }, f2: { pass: f2Pass, data: f2Data }, f3: { pass: f3Pass, data: f3Data } };
    }, vp.w);

    const shotPath = path.join(outDir, `${vp.w}.png`);
    await page.screenshot({ path: shotPath, fullPage: false });
    const isPass = audit.f1.pass && audit.f2.pass && audit.f3.pass && consoleErrors.length === 0;
    if (!isPass) anyFailed = true;
    summary[vp.w] = { pass: isPass, ...audit, consoleErrors, screenshot: shotPath };
    await ctx.close();
  }

  await browser.close();
  console.log(JSON.stringify(summary, null, 2));
  if (anyFailed) {
    console.error("\n[FAIL] mobile layout check failed.");
    process.exit(1);
  }
  console.log("\n[PASS] All mobile layout checks passed.");
  process.exit(0);
}

runAudit().catch((err) => {
  console.error("Audit runner crashed:", err);
  process.exit(1);
});
