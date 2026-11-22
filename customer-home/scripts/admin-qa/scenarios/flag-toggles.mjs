import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { trpcCallNode } from "../trpc-client.mjs";
import { setEmulatorUserRole, getEmulatorUserRole } from "../ux-sweep-roles.mjs";
import { readEnvValue } from "../journeyHelpers.mjs";
import { ADMIN_BASE } from "../adminBase.mjs";

// FLAGQA1: 개발자 화면 스위치를 실제로 끄고 켜며 메뉴·주소·API 가 함께 막히고 돌아오는지 본다. 끝나면 스위치와 점검 계정 직급을 원래대로 되돌린다.
const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const envText = fs.existsSync(path.join(APP_DIR, ".env")) ? fs.readFileSync(path.join(APP_DIR, ".env"), "utf8") : "";
const qaUid = process.env.GO_LIVE_CHECK_UID || readEnvValue("GO_LIVE_CHECK_UID", envText) || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";

const OFF_TEXT = "지금은 꺼져 있는 기능입니다";
const PARTNER_GATE_MSG = "꺼진 기능입니다(파트너 모집)";
const PARTNER_PATHS = ["/partner-dashboard", "/partner-leads", "/partner-referrals", "/partner-hub", "/partner-content", "/partner-frontend", "/partner-campaigns", "/partner-messages", "/partner-analytics", "/partner-settings"];
const PARTNER_NAV = ["/partner-dashboard", "/partner-leads", "/partner-referrals", "/partner-hub"];
const SETTLE_MS = 2500;
// FLAGQA1B: publicFlags 응답은 stale-while-revalidate=20 이라 끈 직후 브라우저가 옛 값을 재사용한다. 라우트를 걸면 플레이라이트가 HTTP 캐시를 끈다.
const FLAGS_ROUTE = /featureFlags\.publicFlags/;

function fail(msg) { throw new Error(`FLAGQA1 ${msg}`); }
const url = (base, p) => `${base}${ADMIN_BASE}${p === "/" ? "" : p}`;

async function gotoAdmin(page, base, p) {
  const flagsLoaded = page.waitForResponse(FLAGS_ROUTE, { timeout: 20000 }).catch(() => null);
  await page.goto(url(base, p), { waitUntil: "domcontentloaded", timeout: 20000 });
  await flagsLoaded;
  await page.waitForTimeout(SETTLE_MS);
}

async function bodyHas(page, text) {
  return (await page.locator("body").innerText()).includes(text);
}

async function expectBlocked(page, base, ep, input, msgPart) {
  try {
    await trpcCallNode(page, ep, input, base, { query: true });
  } catch (e) {
    if (e.status !== 403) fail(`${ep} 꺼짐인데 403 이 아님: ${e.status} ${e.message}`);
    if (msgPart && !String(e.message).includes(msgPart)) fail(`${ep} 403 문구가 다름: ${e.message}`);
    return;
  }
  fail(`${ep} 꺼짐인데 통과됨`);
}

async function expectNotBlocked(page, base, ep, input, msgPart) {
  try {
    await trpcCallNode(page, ep, input, base, { query: true });
  } catch (e) {
    if (e.status === 403 && (!msgPart || String(e.message).includes(msgPart))) fail(`${ep} 켜짐/공용인데 막힘: ${e.message}`);
  }
}

async function withFlag({ page, adminDb, base }, key, checkOff, checkOn, checkRole = "super_admin") {
  const origRole = await getEmulatorUserRole(adminDb, qaUid);
  if (!origRole) fail(`점검 계정(${qaUid})의 원래 직급을 찾을 수 없습니다.`);
  const ref = adminDb.collection("system_feature_flags").doc(key);
  const snap = await ref.get();
  const orig = snap.exists ? snap.data() : null;
  await setEmulatorUserRole(adminDb, qaUid, "super_admin");
  await page.route(FLAGS_ROUTE, (route) => route.continue());
  try {
    await gotoAdmin(page, base, "/");
    await trpcCallNode(page, "featureFlags.toggle", { key, isEnabled: false }, base);
    await setEmulatorUserRole(adminDb, qaUid, checkRole);
    const off = await checkOff();
    await setEmulatorUserRole(adminDb, qaUid, "super_admin");
    await trpcCallNode(page, "featureFlags.toggle", { key, isEnabled: true }, base);
    await setEmulatorUserRole(adminDb, qaUid, checkRole);
    const on = await checkOn();
    return { ui: { pass: true, off, on } };
  } finally {
    await setEmulatorUserRole(adminDb, qaUid, "super_admin");
    try {
      await trpcCallNode(page, "featureFlags.toggle", { key, isEnabled: orig?.isEnabled ?? true }, base);
    } catch {
      if (orig) await ref.set(orig);
      else await ref.delete();
    }
    await setEmulatorUserRole(adminDb, qaUid, origRole);
    await page.unroute(FLAGS_ROUTE).catch(() => {});
  }
}

// FLAGQA1C: 메뉴 그룹은 처음에 접혀 있어 항목이 그려지지 않는다. 그룹 제목이 없으면 0(꺼짐), 있으면 펼친 뒤 센다.
// FLAGQA1E: 사이드바 항목은 a 가 아니라 button.admin-nav-item 이라 그룹 안 버튼 수를 센다.
// FLAGQA1F: 사이드바가 그려질 때까지 기다리고, has 선택자는 그룹 안쪽 기준으로 쓴다.
// MENUFLAG2: 묶음 펼침을 브라우저가 기억하므로 이미 펼쳐져 있으면 누르지 않는다.
async function partnerNavCount(page) {
  await page.locator('nav[aria-label="사이드바 메뉴"] .admin-nav-group-header').first().waitFor({ state: "visible", timeout: 15000 });
  const header = page.locator('nav[aria-label="사이드바 메뉴"] .admin-nav-group-header').filter({ hasText: /^장팀장렌탈$/ });
  if ((await header.count()) === 0) return 0;
  if ((await header.first().getAttribute("aria-expanded")) !== "true") {
    await header.first().click();
    await page.waitForTimeout(300);
  }
  const group = page.locator('nav[aria-label="사이드바 메뉴"] .admin-nav-group').filter({ has: page.locator(".admin-nav-group-header", { hasText: /^장팀장렌탈$/ }) });
  return await group.locator(".admin-nav-item").count();
}

export default [
  {
    id: "flags.partnerRecruiting.offOn",
    mode: "ui",
    page: `${ADMIN_BASE}`,
    run: (ctx) => withFlag(ctx, "partner_recruiting",
      async () => {
        const { page, base } = ctx;
        await gotoAdmin(page, base, "/");
        const nav = await partnerNavCount(page);
        if (nav !== 0) fail(`파트너 메뉴가 꺼짐인데 ${nav}개 보임`);
        for (const p of PARTNER_PATHS) {
          await gotoAdmin(page, base, p);
          if (!(await bodyHas(page, OFF_TEXT))) fail(`${p} 꺼짐인데 안내 화면이 안 나옴`);
        }
        await expectBlocked(page, base, "partnerAdmin.leads", undefined, PARTNER_GATE_MSG);
        await expectBlocked(page, base, "partnerSettlement.tiers", undefined, PARTNER_GATE_MSG);
        await expectBlocked(page, base, "promoLink.list", undefined, PARTNER_GATE_MSG);
        await expectNotBlocked(page, base, "partnerAdmin.settings", undefined, PARTNER_GATE_MSG);
        await expectNotBlocked(page, base, "partnerAdmin.searchPartners", { query: "qa" }, PARTNER_GATE_MSG);
        return { nav, paths: PARTNER_PATHS.length, api: "막힘 3·공용 통과 2" };
      },
      async () => {
        const { page, base } = ctx;
        await gotoAdmin(page, base, "/");
        const nav = await partnerNavCount(page);
        if (nav !== PARTNER_NAV.length) fail(`파트너 메뉴가 켜짐인데 ${nav}개만 보임`);
        for (const p of PARTNER_PATHS) {
          await gotoAdmin(page, base, p);
          if (await bodyHas(page, OFF_TEXT)) fail(`${p} 켜짐인데 안내 화면이 나옴`);
        }
        await expectNotBlocked(page, base, "partnerAdmin.leads", undefined, PARTNER_GATE_MSG);
        return { nav, paths: PARTNER_PATHS.length };
      }, "president"),
  },
  {
    id: "flags.aiCallcenter.offOn",
    mode: "ui",
    page: `${ADMIN_BASE}/developer/features`,
    run: (ctx) => withFlag(ctx, "ai_callcenter",
      async () => {
        const { page, base } = ctx;
        await gotoAdmin(page, base, "/developer/features");
        if (await bodyHas(page, "AI 콜센터 시뮬레이터")) fail("꺼짐인데 개발자 화면에 AI 콜센터 카드가 보임");
        await gotoAdmin(page, base, "/callcenter");
        if (!(await bodyHas(page, OFF_TEXT))) fail("/callcenter 꺼짐인데 안내 화면이 안 나옴");
        return { card: 0 };
      },
      async () => {
        const { page, base } = ctx;
        await gotoAdmin(page, base, "/developer/features");
        if (!(await bodyHas(page, "AI 콜센터 시뮬레이터"))) fail("켜짐인데 개발자 화면에 AI 콜센터 카드가 없음");
        await gotoAdmin(page, base, "/callcenter");
        if (await bodyHas(page, OFF_TEXT)) fail("/callcenter 켜짐인데 안내 화면이 나옴");
        return { card: 1 };
      }),
  },
  {
    id: "flags.excelExport.offOn",
    mode: "ui",
    page: `${ADMIN_BASE}/inbox`,
    run: (ctx) => withFlag(ctx, "excel_data_export",
      async () => {
        const { page, base } = ctx;
        await gotoAdmin(page, base, "/inbox");
        const n = await page.locator('[data-testid="admin-inbox-export-btn"]').count();
        if (n !== 0) fail(`엑셀 스위치 꺼짐인데 내보내기 버튼 ${n}개 보임`);
        return { button: n };
      },
      async () => {
        const { page, base } = ctx;
        await gotoAdmin(page, base, "/inbox");
        await page.locator('[data-testid="admin-inbox-export-btn"]').first().waitFor({ state: "attached", timeout: 15000 });
        return { button: await page.locator('[data-testid="admin-inbox-export-btn"]').count() };
      }),
  },
  {
    id: "flags.partnerDocUpload.offOn",
    mode: "api",
    page: `${ADMIN_BASE}/partner-leads`,
    run: (ctx) => withFlag(ctx, "partner_doc_upload",
      async () => {
        const { page, base } = ctx;
        await expectBlocked(page, base, "partnerAdmin.partnerDocsView", {}, null);
        return { api: "partnerDocsView 403" };
      },
      async () => {
        const { page, base } = ctx;
        await expectNotBlocked(page, base, "partnerAdmin.partnerDocsView", {}, null);
        return { api: "partnerDocsView 403 아님" };
      }),
  },
  {
    id: "flags.menuItem.offOn",
    mode: "ui",
    page: `${ADMIN_BASE}/partner-dashboard`,
    run: (ctx) => withFlag(ctx, "menu_partner_dashboard",
      async () => {
        const { page, base } = ctx;
        await gotoAdmin(page, base, "/");
        const nav = await partnerNavCount(page);
        if (nav !== PARTNER_NAV.length - 1) fail(`현황 메뉴만 꺼졌는데 장팀장렌탈 메뉴가 ${nav}개 보임`);
        await gotoAdmin(page, base, "/partner-dashboard");
        if (!(await bodyHas(page, OFF_TEXT))) fail("/partner-dashboard 꺼짐인데 안내 화면이 안 나옴");
        await gotoAdmin(page, base, "/partner-leads");
        if (await bodyHas(page, OFF_TEXT)) fail("/partner-leads 는 켜짐인데 안내 화면이 나옴");
        return { nav };
      },
      async () => {
        const { page, base } = ctx;
        await gotoAdmin(page, base, "/");
        const nav = await partnerNavCount(page);
        if (nav !== PARTNER_NAV.length) fail(`현황 메뉴 켜짐인데 장팀장렌탈 메뉴가 ${nav}개만 보임`);
        await gotoAdmin(page, base, "/partner-dashboard");
        if (await bodyHas(page, OFF_TEXT)) fail("/partner-dashboard 켜짐인데 안내 화면이 나옴");
        return { nav };
      }, "president"),
  },
  {
    id: "flags.menuDashboard.offOn",
    mode: "ui",
    page: `${ADMIN_BASE}`,
    run: (ctx) => withFlag(ctx, "menu_dashboard",
      async () => {
        const { page, base } = ctx;
        await gotoAdmin(page, base, "/");
        const landed = new URL(page.url()).pathname.replace(/\/+$/, "");
        if (landed !== `${ADMIN_BASE}/inbox`) fail(`첫 화면 꺼짐인데 ${landed} 에 있음(기대 ${ADMIN_BASE}/inbox)`);
        if (await bodyHas(page, OFF_TEXT)) fail("첫 화면 꺼짐인데 꺼짐 안내가 나옴(보이는 첫 메뉴로 가야 함)");
        return { landed };
      },
      async () => {
        const { page, base } = ctx;
        await gotoAdmin(page, base, "/");
        const landed = new URL(page.url()).pathname.replace(/\/+$/, "");
        if (landed !== ADMIN_BASE) fail(`첫 화면 켜짐인데 ${landed} 로 옮겨짐`);
        if (!(await bodyHas(page, "오늘 지점 현황"))) fail("첫 화면 켜짐인데 오늘 지점 현황이 안 보임");
        return { landed };
      }, "president"),
  },
];
