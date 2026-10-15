import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const DEFAULT_BASE = "https://coway.cowaygoodlife.kr";
export const USER_AGENT = "CowayGoodlifeAgency-LinkCheck/1.0";
export const MAX_PAGES = 400;
export const DELAY_MS = 500;

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function loadPlaywright() {
  for (const p of [path.join(APP_DIR, "package.json"), path.join(APP_DIR, "..", "package.json")]) {
    try { return createRequire(p)("playwright"); } catch {}
  }
  try {
    const parent = path.dirname(path.resolve(execSync("git rev-parse --git-common-dir", { encoding: "utf8" }).trim()));
    return createRequire(path.join(parent, "package.json"))("playwright");
  } catch {}
  throw new Error("playwright package not found");
}

export function parseSitemapLocs(xmlText) {
  if (!xmlText) return [];
  return Array.from(xmlText.matchAll(/<loc>(.*?)<\/loc>/g), (m) => m[1]?.trim()).filter(Boolean);
}

export function shouldExcludeLink(href) {
  if (!href || typeof href !== "string") return true;
  const t = href.trim();
  if (t.startsWith("tel:") || t.startsWith("mailto:") || t.startsWith("javascript:")) return true;
  try {
    const p = (t.startsWith("http://") || t.startsWith("https://")) ? new URL(t).pathname : t;
    if (p.startsWith("/ops-") || p.startsWith("/m/") || p === "/m") return true;
    if (/\.(png|jpe?g|gif|svg|webp|ico|pdf|zip|css|js|map)$/i.test(p)) return true;
    return false;
  } catch { return true; }
}

export function normalizeLink(href, currentUrl, baseOrigin = DEFAULT_BASE) {
  if (!href || typeof href !== "string" || shouldExcludeLink(href)) return null;
  try {
    const current = currentUrl ? new URL(currentUrl, baseOrigin) : new URL(baseOrigin);
    const resolved = new URL(href.trim(), current);
    if (resolved.origin !== new URL(baseOrigin).origin) return null;
    resolved.hash = "";

    // Remove utm_* query params
    const keysToDelete = [];
    for (const key of resolved.searchParams.keys()) {
      if (key.toLowerCase().startsWith("utm_")) {
        keysToDelete.push(key);
      }
    }
    for (const key of keysToDelete) {
      resolved.searchParams.delete(key);
    }

    // Normalize trailing slash: if pathname ends with / and is not root "/", remove it
    if (resolved.pathname.length > 1 && resolved.pathname.endsWith("/")) {
      resolved.pathname = resolved.pathname.slice(0, -1);
    }

    return resolved.href;
  } catch { return null; }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function crawlStoreLinks({ outPath = "_prod_batches/JOURNEY/crawl-store-links.json", baseOrigin = DEFAULT_BASE } = {}) {
  const startedAt = new Date().toISOString();
  const { chromium } = loadPlaywright();
  const queue = [], visited = new Set(), fromMap = new Map();

  function addToQueue(rawUrl, fromUrl = null) {
    const norm = normalizeLink(rawUrl, fromUrl, baseOrigin);
    if (!norm || visited.has(norm) || queue.includes(norm)) return;
    queue.push(norm);
    if (fromUrl && !fromMap.has(norm)) fromMap.set(norm, fromUrl);
  }

  for (const p of ["/", "/benefits", "/reviews", "/search?q=" + encodeURIComponent("정수기")]) addToQueue(p);

  try {
    const sRes = await fetch(`${baseOrigin}/sitemap-store.xml`, { headers: { "User-Agent": USER_AGENT } });
    if (sRes.ok) for (const loc of parseSitemapLocs(await sRes.text())) addToQueue(loc);
  } catch (err) { console.warn("Sitemap fetch failed:", err.message); }

  const broken = [], notFound = [], consoleErrors = [];
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ userAgent: USER_AGENT, viewport: { width: 375, height: 812 } });
  const page = await context.newPage();

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push({ url: page.url(), text: msg.text() });
    }
  });
  page.on("pageerror", (err) => {
    consoleErrors.push({ url: page.url(), text: err.message || String(err) });
  });

  let processedCount = 0;
  let mobileMenuOpened = false;

  while (queue.length > 0 && processedCount < MAX_PAGES) {
    const targetUrl = queue.shift();
    if (visited.has(targetUrl)) continue;
    visited.add(targetUrl);
    processedCount++;
    if (processedCount % 10 === 0 || processedCount === 1) {
      console.log(`[crawl] (${processedCount}/${Math.min(MAX_PAGES, processedCount + queue.length)}) visited: ${targetUrl} (queue: ${queue.length})`);
    }

    const fromUrl = fromMap.get(targetUrl) || null;
    let status = 200;
    try {
      const resp = await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 15000 });
      if (resp) status = resp.status();
      await Promise.race([
        page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {}),
        sleep(4000),
      ]);
    } catch (err) {
      broken.push({ url: targetUrl, status: 0, from: fromUrl, error: err.message });
      continue;
    }

    if (status >= 400) broken.push({ url: targetUrl, status, from: fromUrl });

    const bodyText = await page.evaluate(() => document.body?.innerText || "");
    if (bodyText.includes("페이지를 찾을 수 없습니다")) {
      notFound.push({ url: targetUrl, from: fromUrl });
    }

    // On first page (homepage), click bottom bar "메뉴" button to collect menu links
    if (!mobileMenuOpened && targetUrl === `${baseOrigin}/`) {
      try {
        const menuBtn = page.locator('nav button:has-text("메뉴"), button[aria-label="메뉴 열기"]').first();
        if (await menuBtn.count() > 0) {
          await menuBtn.click();
          await sleep(1000);
          mobileMenuOpened = true;
        }
      } catch (err) {
        console.warn("Mobile menu click attempt:", err.message);
      }
    }

    const hrefs = await page.evaluate(() => Array.from(document.querySelectorAll('a[href]'), (a) => a.getAttribute("href")).filter(Boolean));
    for (const h of hrefs) {
      if (queue.length + processedCount >= MAX_PAGES * 2) break;
      addToQueue(h, targetUrl);
    }
    await sleep(DELAY_MS);
  }

  await browser.close();
  const finishedAt = new Date().toISOString();
  const reportData = { pages: processedCount, startedAt, finishedAt, broken, notFound, consoleErrors };
  const resolvedOut = path.resolve(process.cwd(), outPath);
  fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
  fs.writeFileSync(resolvedOut, JSON.stringify(reportData, null, 2), "utf-8");

  console.log(`Crawl completed: ${processedCount} pages. Broken: ${broken.length}, NotFound: ${notFound.length}, Errors: ${consoleErrors.length}`);
  return reportData;
}

if (process.argv[1] && process.argv[1].endsWith("crawl-store-links.mjs")) {
  const args = process.argv.slice(2);
  let outPath = "_prod_batches/JOURNEY/crawl-store-links.json", baseOrigin = DEFAULT_BASE;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--out" && args[i + 1]) { outPath = args[++i]; }
    else if (args[i] === "--base" && args[i + 1]) { baseOrigin = args[++i]; }
  }
  crawlStoreLinks({ outPath, baseOrigin }).catch((err) => { console.error("Crawl error:", err); process.exit(1); });
}
