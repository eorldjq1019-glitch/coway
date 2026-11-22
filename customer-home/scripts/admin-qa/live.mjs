import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { currentHead } from "../qa-commit.mjs";
import { getAuthTokensForRole, injectAuthIntoBrowser, QA_ROLES } from "./live-auth.mjs";
import { getExecutionPlan, getChangedAdminRoutes, ALL_ADMIN_ROUTES } from "./live-routes.mjs";
import { collectVisitDataInBrowser, evaluateVisitViolations, FEATURE_OFF_TEXT } from "./live-visit.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const APP_DIR = path.resolve(__dirname, "../..");
const req = createRequire(path.join(APP_DIR, "package.json"));

export function assertNoWriteScenarios(argv = process.argv) {
  const disallowed = ["write-safe", "destructive", "external"];
  const joined = argv.join(" ");
  for (const d of disallowed) {
    if (new RegExp(`\\b${d}\\b`).test(joined)) {
      throw new Error(`live 모드에서는 쓰기 시나리오(${d})를 실행할 수 없습니다`);
    }
  }
}

export function buildFactsLive({
  commit, base, startedAt, roles, violations = [], screenshots = [], changedRoutes = [], visits = [], plannedVisits = 0,
}) {
  return {
    lane: {
      commit, mode: "live-readonly", startedAt, base, firebaseProject: "coway-2026",
      roles: roles || [...QA_ROLES], routeCount: ALL_ADMIN_ROUTES.length,
    },
    plannedVisits,
    visits,
    violations,
    screenshots,
    changedRoutes,
  };
}

export function loadCheckScriptSrc() {
  return fs.readFileSync(path.join(__dirname, "live-checks.browser.js"), "utf8");
}

export async function waitForPageReady(page, maxWaitSec = 90) {
  const maxAttempts = Math.floor((maxWaitSec * 1000) / 1500);
  for (let i = 0; i < maxAttempts; i++) {
    const text = await page.locator("body").innerText().catch(() => "");
    if (text.includes(FEATURE_OFF_TEXT)) return true;
    if (!text.includes("화면을 준비하고 있습니다") && text.length > 200) {
      return true;
    }
    await page.waitForTimeout(1500);
  }
  return false;
}

export async function collectVisitDataWithRetry(page, maxWaitMs = 10000, intervalMs = 500) {
  const read = () =>
    page.evaluate(collectVisitDataInBrowser).catch(() => ({
      shell: false, loginScreen: false, roleLabel: "", darkApplied: false,
    }));
  let visitData = await read();
  const maxAttempts = Math.floor(maxWaitMs / intervalMs);
  for (let i = 0; i < maxAttempts && !visitData.featureOff && (!visitData.roleLabel || visitData.roleLabel === "확인 중"); i++) {
    if (page.waitForTimeout) {
      await page.waitForTimeout(intervalMs);
    }
    visitData = await read();
  }
  return visitData;
}

export async function runLiveMain() {
  assertNoWriteScenarios(process.argv);

  const args = process.argv.slice(2);
  const getOpt = (n, d = "") => {
    const i = args.indexOf(n);
    return i >= 0 && args[i + 1] ? args[i + 1] : d;
  };

  const isSelftest = args.includes("--selftest");
  const base = getOpt("--base", process.env.QA_BASE || "http://localhost:3002");
  const outDir = getOpt("--out", path.resolve(APP_DIR, "_prod_batches/ADMIN_LIVE_QA"));

  const plan = getExecutionPlan();
  const plannedVisits = plan.reduce((sum, p) => sum + p.routes.length * p.themes.length, 0);
  const changedRoutes = getChangedAdminRoutes(APP_DIR);

  if (isSelftest) {
    console.log(`[live] --selftest: ${plan.length}개 역할 계획 확인 (계획 방문 ${plannedVisits}회)`);
    console.log(`[live] 전체 라우트: ${ALL_ADMIN_ROUTES.length}개, 변경 라우트: ${changedRoutes.length}개`);
    return { plan, plannedVisits, changedRoutes };
  }

  const { chromium } = req("playwright");
  fs.mkdirSync(outDir, { recursive: true });
  const checkScriptSrc = loadCheckScriptSrc();

  const startTime = new Date().toISOString();
  const violations = [];
  const screenshots = [];
  const visits = [];
  const browser = await chromium.launch();
  const adminBase = `${base}/ops-f4zbc3ay`;
  const loginUrl = `${adminBase}/login`;

  try {
    for (const { role, routes, themes } of plan) {
      console.error(`[live] 역할 ${role} 로그인 준비`);
      const authData = await getAuthTokensForRole(role, { appDir: APP_DIR });

      for (const theme of themes) {
        const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const page = await context.newPage();

        await injectAuthIntoBrowser(page, loginUrl, authData);
        await page.evaluate((th) => localStorage.setItem("admin-theme", th), theme);

        for (const route of routes) {
          const targetUrl = `${adminBase}${route}`;
          await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
          const ready = await waitForPageReady(page, 90);
          if (!ready) {
            violations.push({ role, theme, route, kind: "loading_stuck", detail: "90초 내 로딩 미완료" });
          }

          const visitData = await collectVisitDataWithRetry(page);

          const visit = {
            role, theme, route, ready,
            shell: visitData.shell, loginScreen: visitData.loginScreen,
            roleLabel: visitData.roleLabel, darkApplied: visitData.darkApplied,
            featureOff: Boolean(visitData.featureOff),
          };
          visits.push(visit);

          for (const v of evaluateVisitViolations(visit)) {
            violations.push(v);
          }

          const pageViolations = await page.evaluate(`(${checkScriptSrc})()`).catch((e) => [{
            kind: "check_error", detail: String(e).slice(0, 120),
          }]);

          for (const v of pageViolations) {
            violations.push({ role, theme, route, ...v });
          }

          if (changedRoutes.includes(route)) {
            const safeName = `${role}_${theme}_${(route || "home").replace(/\//g, "_")}.png`;
            const shotPath = path.join(outDir, safeName);
            await page.screenshot({ path: shotPath, fullPage: false });
            screenshots.push(safeName);
          }
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }

  const facts = buildFactsLive({
    commit: currentHead(APP_DIR),
    base,
    startedAt: startTime,
    roles: plan.map((p) => p.role),
    plannedVisits,
    visits,
    violations,
    screenshots,
    changedRoutes,
  });

  fs.writeFileSync(path.join(outDir, "facts-live.json"), JSON.stringify(facts, null, 2));
  console.log(`[live] 완료: 위반 ${violations.length}건, 스크린샷 ${screenshots.length}건, 방문 ${visits.length}건`);
  return facts;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  runLiveMain()
    .then((res) => {
      if (res?.violations?.length > 0) process.exit(1);
      process.exit(0);
    })
    .catch((err) => {
      console.error("[live] 치명적 오류:", err.message);
      process.exit(1);
    });
}
