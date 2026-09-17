import fs from "fs";
import path from "path";
import { chromium } from "playwright";
import { getSuperAdminCredentials, loginAndSetupContext } from "./authHelper.mjs";

const BASE_URL = "https://eorldjq1019-glitch-coway-4dsk.vercel.app";

const ROUTES = [
  "/admin",
  "/admin/approvals",
  "/admin/assets",
  "/admin/audit",
  "/admin/audit-logs",
  "/admin/branches",
  "/admin/callcenter",
  "/admin/customers",
  "/admin/developer-console",
  "/admin/growth",
  "/admin/inbox",
  "/admin/legal",
  "/admin/marketing-consents",
  "/admin/operations",
  "/admin/partner-analytics",
  "/admin/partner-campaigns",
  "/admin/partner-content",
  "/admin/partner-frontend",
  "/admin/partner-hub",
  "/admin/partner-leads",
  "/admin/partner-messages",
  "/admin/partner-referrals",
  "/admin/partner-settings",
  "/admin/pricing-rules",
  "/admin/products",
  "/admin/reports",
  "/admin/scenes",
  "/admin/staff-approvals",
  "/admin/system",
  "/admin/tags",
  "/admin/visitors",
  "/admin/login"
];

function routeToSlug(r) {
  return r.replace(/^\//, "").replace(/\//g, "_");
}

async function runSweep() {
  console.log("=== Starting 32 Admin Routes Sweep (GO-LIVE CHECK 2) ===");
  const startTime = Date.now();

  const creds = await getSuperAdminCredentials();
  console.log(`Authenticated as super_admin (UID: ${creds.maskedUid}, Email: ${creds.maskedEmail})`);

  const browser = await chromium.launch({ headless: true });

  // 1. Create authenticated context for the 31 admin routes
  console.log("Setting up authenticated browser context...");
  const authContext = await browser.newContext();
  await loginAndSetupContext(authContext, creds, BASE_URL);

  // 2. Create unauthenticated context for /admin/login
  const anonContext = await browser.newContext();

  const results = [];
  const shotsDir = path.resolve(import.meta.dirname, "shots");
  if (!fs.existsSync(shotsDir)) {
    fs.mkdirSync(shotsDir, { recursive: true });
  }

  for (let i = 0; i < ROUTES.length; i++) {
    const route = ROUTES[i];
    const slug = routeToSlug(route);
    const isLoginRoute = route === "/admin/login";
    const context = isLoginRoute ? anonContext : authContext;

    console.log(`\n[${i + 1}/${ROUTES.length}] Sweeping ${route}...`);

    const viewports = [
      { width: 375, height: 812, name: "375" },
      { width: 1280, height: 800, name: "1280" }
    ];

    const routeConsoleErrors = [];
    const routeFailedRequests = [];
    const shots = {};
    let firstRowOpened = false;
    let detailShot = null;
    let bodyLength = 0;
    let note = "";

    for (const vp of viewports) {
      const page = await context.newPage({ viewport: { width: vp.width, height: vp.height } });

      page.on("console", (msg) => {
        if (msg.type() === "error") {
          const text = msg.text();
          // Filter known benign noise like favicon 404 or analytics blocked
          if (!text.includes("favicon") && !text.includes("ERR_BLOCKED_BY_CLIENT")) {
            routeConsoleErrors.push(`[${vp.name}] ${text}`);
          }
        }
      });

      page.on("response", async (res) => {
        const status = res.status();
        const url = res.url();
        if (status >= 400) {
          const req = res.request();
          const headers = req.headers();
          const hasAuthHeader = !!(headers["authorization"] || headers["Authorization"]);
          let procedure = "unknown";
          if (url.includes("/api/trpc/")) {
            procedure = url.split("/api/trpc/")[1]?.split("?")[0] || "trpc";
          }
          let errorBody = "";
          try {
            errorBody = (await res.text()).slice(0, 300);
          } catch {}

          routeFailedRequests.push({
            url,
            status,
            procedure,
            hasAuthHeader,
            errorBody,
            viewport: vp.name
          });
        }
      });

      try {
        await page.goto(`${BASE_URL}${route}`, {
          waitUntil: "networkidle",
          timeout: 30000
        });
      } catch (navErr) {
        console.warn(`Navigation warning for ${route} (${vp.name}):`, navErr.message);
      }

      // Allow animations and async queries to settle
      await page.waitForTimeout(2000);

      const shotFileName = `${slug}_${vp.name}.png`;
      const shotPath = path.join(shotsDir, shotFileName);
      await page.screenshot({ path: shotPath, fullPage: false });
      shots[vp.name] = `shots/${shotFileName}`;

      const text = await page.evaluate(() => document.body.innerText || "");
      if (vp.name === "1280") {
        bodyLength = text.trim().length;
      }

      // Check first row click on desktop view
      if (vp.name === "1280" && !isLoginRoute && !firstRowOpened) {
        try {
          const rowSelector = "table tbody tr, [role='row']:not(:first-child), .cursor-pointer, .border-b";
          const rows = page.locator(rowSelector);
          const count = await rows.count();
          if (count > 0) {
            // Find a clickable non-button row
            for (let r = 0; r < Math.min(count, 3); r++) {
              const row = rows.nth(r);
              const rowText = (await row.innerText() || "").trim();
              if (rowText && !rowText.includes("저장") && !rowText.includes("삭제")) {
                await row.click({ timeout: 2000 }).catch(() => {});
                await page.waitForTimeout(1000);

                // Check if a modal, drawer, or detail panel opened
                const hasDrawer = await page.locator("[role='dialog'], .drawer, [data-state='open'], .modal").count();
                if (hasDrawer > 0) {
                  firstRowOpened = true;
                  const detailFileName = `${slug}_detail_1280.png`;
                  const detailPath = path.join(shotsDir, detailFileName);
                  await page.screenshot({ path: detailPath });
                  detailShot = `shots/${detailFileName}`;
                  break;
                }
              }
            }
          }
        } catch {
          // Row click is optional if no table exists
        }
      }

      await page.close();
    }

    // PASS criteria: 0 console errors, 0 5xx responses, body text >= 150 chars
    const has5xx = routeFailedRequests.some((r) => r.status >= 500);
    const isPass = routeConsoleErrors.length === 0 && !has5xx && bodyLength >= 150;
    const status = isPass ? "PASS" : "FAIL";

    if (isPass) {
      note = `정상 렌더링 완료 (본문 길이: ${bodyLength}자)`;
    } else {
      const reasons = [];
      if (routeConsoleErrors.length > 0) reasons.push(`콘솔오류 ${routeConsoleErrors.length}건`);
      if (has5xx) reasons.push("5xx 서버오류");
      if (bodyLength < 150) reasons.push(`빈 화면 의심(${bodyLength}자)`);
      note = reasons.join(", ");
    }

    console.log(`  -> Status: ${status} | BodyLength: ${bodyLength} | ConsoleErrors: ${routeConsoleErrors.length} | FailedReqs: ${routeFailedRequests.length}`);
    if (routeFailedRequests.length > 0) {
      for (const fr of routeFailedRequests) {
        console.log(`     [${fr.viewport}] ${fr.status} ${fr.procedure} (authHeader: ${fr.hasAuthHeader})`);
      }
    }

    results.push({
      route,
      status,
      shots,
      detailShot,
      firstRowOpened,
      bodyLength,
      consoleErrors: routeConsoleErrors,
      failedRequests: routeFailedRequests,
      note
    });
  }

  await browser.close();

  const outputPath = path.resolve(import.meta.dirname, "sweep.json");
  fs.writeFileSync(outputPath, JSON.stringify(results, null, 2), "utf8");
  console.log(`\n=== Sweep Complete! Saved ${results.length} routes to ${outputPath} ===`);
  const passCount = results.filter((r) => r.status === "PASS").length;
  console.log(`Summary: PASS ${passCount} / ${results.length} (Elapsed: ${Math.round((Date.now() - startTime) / 1000)}s)`);

  return results;
}

runSweep().catch((err) => {
  console.error("Fatal error in sweep:", err);
  process.exit(1);
});
