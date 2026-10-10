import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execSync } from "node:child_process";
import { login, relogin } from "./auth.mjs";
import { assertDoc, judge } from "./assert.mjs";
import { wrapPageGoto } from "./adminBase.mjs";
import { isRateLimited, RETRY_WAIT_MS } from "./retry429.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(__dirname, "../..");

function loadPlaywright() {
  try {
    return createRequire(path.join(APP_DIR, "package.json"))("playwright");
  } catch {}
  try {
    return createRequire(path.join(APP_DIR, "..", "package.json"))("playwright");
  } catch {}
  try {
    const gitDir = execSync("git rev-parse --git-common-dir", { encoding: "utf8" }).trim();
    const parent = path.dirname(path.resolve(gitDir));
    return createRequire(path.join(parent, "package.json"))("playwright");
  } catch (err) {
    console.error(`[drive] Failed to resolve playwright: ${err.message}`);
    process.exit(1);
  }
}

export async function runScenarios({ base = "http://localhost:3002", scenarios = "routes-all", adminDb, out, shotsDir }) {
  process.on("unhandledRejection", (e) => console.error("[drive] unhandledRejection", String(e).slice(0, 200)));
  const { chromium } = loadPlaywright();
  const scenarioList = (Array.isArray(scenarios) ? scenarios : String(scenarios).split(",")).map((s) => s.trim());
  const actualShotsDir = shotsDir || path.resolve(APP_DIR, "_prod_batches/ADMIN_FULL_QA_20260918/shots");
  fs.mkdirSync(actualShotsDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  wrapPageGoto(page);
  page.on("dialog", (d) => d.accept().catch(() => {}));

  const pageErrors = [];
  const consoleErrors = [];
  const httpErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err?.message || err).slice(0, 200)));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 200));
  });
  page.on("response", async (res) => {
    try {
      const url = res.url();
      if (url.includes("/api/trpc/") && res.status() >= 400) {
        let body = "";
        try {
          body = (await res.text()).slice(0, 300);
        } catch {}
        httpErrors.push({ url, status: res.status(), body });
      }
    } catch {}
  });

  await login(page, base);

  const facts = {
    lane: {},
    routes: {},
    scenarios: {},
    summary: {
      routes: { total: 0, fail: 0 },
      scenarios: { total: 0, pass: 0, fail: 0, skipped: 0 },
    },
  };

  const expectedPath = path.resolve(APP_DIR, "_prod_batches/ADMIN_FULL_QA_20260918/expected.json");
  const expected = fs.existsSync(expectedPath) ? JSON.parse(fs.readFileSync(expectedPath, "utf8")) : {};

  if (scenarioList.includes("routes-all")) {
    const { runRoutesAll } = await import("./scenarios/routes-all.mjs");
    const routeRes = await runRoutesAll({
      page,
      base,
      shotsDir: actualShotsDir,
      pageErrors,
      consoleErrors,
      appDir: APP_DIR,
    });
    facts.routes = routeRes.routes;
    facts.summary.routes = routeRes.summary;
  }

  const sessionLastSet = new Set(expected.sessionLast || []);
  const otherScenarios = scenarioList.filter((s) => s !== "routes-all");

  for (const scenName of otherScenarios) {
    const scenFile = path.resolve(__dirname, `scenarios/${scenName}.mjs`);
    if (!fs.existsSync(scenFile)) continue;
    const mod = await import(pathToFileURL(scenFile).href);
    const list = Array.isArray(mod.default) ? [...mod.default] : [];

    list.sort((a, b) => {
      const aLast = sessionLastSet.has(a.id) ? 1 : 0;
      const bLast = sessionLastSet.has(b.id) ? 1 : 0;
      return aLast - bLast;
    });

    for (const item of list) {
      console.log("[drive] ▶ " + item.id);
      let scenData = null;

      for (let attempt = 0; attempt < 2; attempt++) {
        pageErrors.length = 0;
        consoleErrors.length = 0;
        httpErrors.length = 0;
        let uiResult = null, docResult = null, pass = true, errStr = null;
        const mode = item.mode;

        if (!mode || (mode !== "ui" && mode !== "api")) {
          pass = false;
          errStr = `invalid mode: ${mode}`;
        }

        try {
          const runRes = await item.run({
            page,
            adminDb,
            relogin: () => relogin(page, base),
            base,
          });
          uiResult = runRes?.ui;
          if (runRes?.doc && adminDb) {
            docResult = await assertDoc(adminDb, runRes.doc);
            if (!docResult.pass) pass = false;
          }
          if (sessionLastSet.has(item.id)) await relogin(page, base);
        } catch (err) {
          pass = false;
          errStr = String(err?.message || err).slice(0, 300);
          uiResult = { pass: false, error: errStr };
          try {
            if (item.page) await page.goto(base + item.page, { waitUntil: "domcontentloaded", timeout: 15000 });
          } catch {}
        }

        if (pageErrors.length > 0 || consoleErrors.length > 0) pass = false;
        scenData = {
          pass,
          mode,
          ui: uiResult,
          doc: docResult,
          consoleErrors: consoleErrors.slice(0, 5).map((e) => String(e).slice(0, 200)),
          pageErrors: pageErrors.slice(0, 5).map((e) => String(e).slice(0, 200)),
          httpErrors: httpErrors.slice(0, 5),
        };
        if (errStr) scenData.error = errStr;
        if (attempt > 0) scenData.retried429 = true;

        if (pass || attempt > 0 || !isRateLimited(scenData)) break;
        console.log(`[drive] ⏳ 429 rate limit hit on ${item.id}, waiting ${RETRY_WAIT_MS}ms before retry...`);
        await new Promise((r) => setTimeout(r, RETRY_WAIT_MS));
      }

      facts.scenarios[item.id] = scenData;
      facts.summary.scenarios.total++;
      if (scenData.pass) facts.summary.scenarios.pass++;
      else facts.summary.scenarios.fail++;
    }
  }

  const judgment = judge(facts, expected, scenarioList);

  if (out) {
    const outPath = path.isAbsolute(out) ? out : path.resolve(APP_DIR, out);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(facts, null, 2), "utf8");
  }

  await browser.close();
  return { facts, pass: judgment.pass, errors: judgment.errors };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv.includes("--selftest")) {
    loadPlaywright();
    console.log("✅ [drive] selftest passed (playwright loaded and runScenarios available)");
    process.exit(0);
  }
}
