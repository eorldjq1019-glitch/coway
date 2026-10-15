import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EXTRA, summarizeUxSweep } from "./ux-sweep.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIT_PATH = path.resolve(__dirname, "contrast-audit.browser.js");

export const PUBLIC_ROUTES = [
  "/",
  "/privacy",
  "/terms",
  "/promo",
  "/confirm",
  "/benefits",
  "/reviews",
  "/search",
  "/404",
];
export const THEMES = ["light", "dark"];
export const VIEWPORTS = [
  ["pc", { width: 1280, height: 900 }],
  ["m375", { width: 375, height: 812 }],
];

export const NOTRANS = "*,*::before,*::after{transition:none!important;animation:none!important}";

export async function runPublicUxSweep({
  browser,
  base,
  outDir,
  routes = PUBLIC_ROUTES,
  keyPrefix = "public",
}) {
  let auditCode = "";
  try {
    auditCode = fs.readFileSync(AUDIT_PATH, "utf8").replace(/^\s*\/\/.*$/gm, "").trim().replace(/;\s*$/, "");
  } catch (err) {
    console.error(`[ux-sweep-public] Failed to read ${AUDIT_PATH}: ${err.message}`);
  }

  const rawResults = {};

  for (const [vp, size] of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: size, isMobile: vp === "m375" });
    const pg = await ctx.newPage();
    let errs = [];

    pg.on("console", (m) => {
      if (m.type() === "error") errs.push(m.text().slice(0, 140));
    });
    pg.on("pageerror", (err) => {
      errs.push(String(err?.message || err).slice(0, 140));
    });
    pg.on("response", (r) => {
      if (r.status() >= 500) {
        try {
          const pathOnly = new URL(r.url()).pathname;
          errs.push(`HTTP ${r.status()} ${pathOnly}`.slice(0, 80));
        } catch {
          errs.push(`HTTP ${r.status()} ${r.url().split("?")[0]}`.slice(0, 80));
        }
      }
    });

    const measure = async (key) => {
      await pg.addStyleTag({ content: NOTRANS }).catch(() => {});
      await pg.waitForTimeout(500);
      const c = auditCode
        ? await pg.evaluate(`(${auditCode})(${JSON.stringify(key)})`).catch((e) => ({ n: -1, out: [String(e).slice(0, 80)] }))
        : { n: 0, out: [] };
      const x = await pg.evaluate(EXTRA).catch(() => ({ clip: [], timeOnly: [], eng: [], overlap: [] }));
      rawResults[key] = {
        contrast: c.n,
        low: (c.out || []).slice(0, 5),
        clip: x.clip || [],
        timeOnly: x.timeOnly || [],
        english: x.eng || [],
        overlap: x.overlap || [],
        consoleErrors: errs.slice(0, 4),
      };
      errs = [];
    };

    for (const theme of THEMES) {
      for (const routePath of routes) {
        const key = `${keyPrefix}:${vp}:${theme}:${routePath}`;
        try {
          await pg.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 20000 });
          await pg.evaluate((t) => localStorage.setItem("theme", t), theme).catch(() => {});
          await pg.goto(`${base}${routePath}`, { waitUntil: "domcontentloaded", timeout: 20000 });
          await Promise.race([
            pg.waitForLoadState("networkidle").catch(() => {}),
            pg.waitForTimeout(4000),
          ]);
        } catch {
          rawResults[key] = { error: "이동 실패" };
          continue;
        }

        await measure(key);
        if (outDir) {
          const safeName = routePath === "/" ? "root" : routePath.replace(/^\//, "").replace(/\//g, "_");
          await pg.screenshot({ path: path.join(outDir, `${keyPrefix}_${vp}_${theme}_${safeName}.png`) }).catch(() => {});
        }
      }
    }

    await ctx.close().catch(() => {});
  }

  return summarizeUxSweep(rawResults);
}
