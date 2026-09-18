import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SEL } from "../selectors.mjs";

export const ROLE_RANK = {
  pending: 0, rejected: 0, agent: 1, manager: 2, branch_manager: 3, president: 4, super_admin: 5,
};

export const ROUTES = [
  { path: "/admin/login", kind: "aux", expectHeading: "관리자 로그인" },
  { path: "/admin", kind: "page", expectHeading: "지점 실시간 총괄 관제탑", minRole: "agent" },
  { path: "/admin/products", kind: "page", expectHeading: "제품 마스터 관리", minRole: "manager" },
  { path: "/admin/scenes", kind: "page", expectHeading: "실사 배치 편집", minRole: "manager" },
  { path: "/admin/assets", kind: "page", expectHeading: "이미지 자산 보관함", minRole: "manager" },
  { path: "/admin/audit", kind: "aux", expectHeading: "시스템 보안 감사 로그" },
  { path: "/admin/audit-logs", kind: "page", expectHeading: "시스템 보안 감사 로그", minRole: "president" },
  { path: "/admin/developer-console", kind: "page", expectHeading: "개발자 기능 제어 센터", minRole: "super_admin" },
  { path: "/admin/tags", kind: "page", expectHeading: "제품 운영 태그 사전", minRole: "manager" },
  { path: "/admin/approvals", kind: "page", expectHeading: "지점 관리자 승인 & 역할 관리 센터", minRole: "president" },
  { path: "/admin/branches", kind: "page", expectHeading: "지점·조직도 관리", minRole: "president" },
  { path: "/admin/operations", kind: "page", expectHeading: "지점 자동화 & 태그 운영 관제 센터", minRole: "manager" },
  { path: "/admin/inbox", kind: "page", expectHeading: "상담원 인박스", minRole: "agent" },
  { path: "/admin/customers", kind: "page", expectHeading: "상담 전환 및 시스템 운영 관리", minRole: "agent" },
  { path: "/admin/marketing-consents", kind: "page", expectHeading: "마케팅 수신 동의자 관리", minRole: "manager" },
  { path: "/admin/callcenter", kind: "page", expectHeading: "AI 콜센터 & CTI 관제 (데모)", minRole: "super_admin" },
  { path: "/admin/growth", kind: "page", expectHeading: "패키지 프로모션 & 결합 혜택 운영", minRole: "manager" },
  { path: "/admin/partner-leads", kind: "page", expectHeading: "파트너스 지원자 관리", minRole: "agent" },
  { path: "/admin/partner-referrals", kind: "page", expectHeading: "추천인 실적 & 3.3% 세무 정산", minRole: "agent" },
  { path: "/admin/partner-hub", kind: "page", expectHeading: "파트너스 리크루팅 & 운영 설정 허브", minRole: "manager" },
  { path: "/admin/partner-content", kind: "page", expectHeading: "파트너스 콘텐츠 스튜디오", minRole: "manager" },
  { path: "/admin/partner-frontend", kind: "page", expectHeading: "파트너스 프론트엔드 콘텐츠 관리자", minRole: "president" },
  { path: "/admin/partner-campaigns", kind: "page", expectHeading: "추천 캠페인·전환 분석", minRole: "manager" },
  { path: "/admin/partner-messages", kind: "page", expectHeading: "자동 발송 준비", minRole: "manager" },
  { path: "/admin/partner-analytics", kind: "page", expectHeading: "파트너스 운영 분석", minRole: "manager" },
  { path: "/admin/partner-settings", kind: "page", expectHeading: "파트너스 사이트 설정", minRole: "president" },
  { path: "/admin/visitors", kind: "page", expectHeading: "방문자 행동 분석", minRole: "manager" },
  { path: "/admin/reports", kind: "page", expectHeading: "성과 분석 & 전환 퍼널 리포트", minRole: "manager" },
  { path: "/admin/pricing-rules", kind: "page", expectHeading: "전역 가격 규칙 및 특판 코드 관리", minRole: "president" },
  { path: "/admin/legal", kind: "page", expectHeading: "약관 관리", minRole: "president" },
  { path: "/admin/system", kind: "page", expectHeading: "시스템 운영 설정", minRole: "manager" },
];

async function fetchRole(page) {
  try {
    return await page.evaluate(async () => {
      const token = await new Promise((res) => {
        const req = indexedDB.open("firebaseLocalStorageDb");
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("firebaseLocalStorage", "readonly");
          const getReq = tx.objectStore("firebaseLocalStorage").getAll();
          getReq.onsuccess = () => res(getReq.result?.[0]?.value?.stsTokenManager?.accessToken || null);
          getReq.onerror = () => res(null);
        };
        req.onerror = () => res(null);
      });
      if (!token) return null;
      const resp = await fetch("/api/trpc/auth.me", { headers: { Authorization: `Bearer ${token}` } });
      const data = await resp.json();
      return data?.result?.data?.json?.role || data?.result?.data?.role || null;
    });
  } catch {
    return null;
  }
}

export async function runRoutesAll({ page, base, shotsDir, pageErrors, consoleErrors, appDir }) {
  fs.mkdirSync(shotsDir, { recursive: true });
  const results = {};
  let totalFail = 0;
  let userRole = await fetchRole(page);

  page.on("response", async (res) => {
    if (res.url().includes("/api/trpc/auth.me") && res.ok()) {
      try {
        const json = await res.json();
        const me = json?.result?.data?.json || json?.result?.data;
        if (me?.role) userRole = me.role;
      } catch {}
    }
  });

  for (const route of ROUTES) {
    pageErrors.length = 0;
    consoleErrors.length = 0;
    if (!userRole) userRole = await fetchRole(page);

    const isDenied = Boolean(
      route.minRole && userRole && (ROLE_RANK[userRole] ?? 0) < (ROLE_RANK[route.minRole] ?? 0)
    );
    const targetHeading = isDenied ? "상위 관리자 전용 메뉴입니다" : route.expectHeading;

    const routeRunner = async () => {
      const url = `${base}${route.path}`;
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });

      if (route.kind === "aux") {
        await page.waitForTimeout(1000);
        return { heading: `REDIRECT:${page.url()}`, headingMatch: true, hasAuthError: false, relShot: "", isDenied };
      }

      const sel = `${SEL[route.path]?.heading || "h1"}, h1, h2, [role="heading"], .admin-breadcrumb strong`;
      try {
        await page.locator(sel).first().waitFor({ state: "visible", timeout: 15000 });
      } catch {}
      await page.waitForTimeout(1500);

      const bodyText = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ");
      const hasAuthError = !isDenied && /관리자 로그인|권한이 없|403/.test(bodyText);

      const headings = await page.locator(sel).allInnerTexts();
      const matched = headings.find((h) => h.trim().includes(targetHeading));
      const heading = matched ? matched.trim() : (headings[0]?.trim() || "");
      const headingMatch = Boolean(matched);

      const slug = route.path === "/admin" ? "admin" : route.path.replace(/^\/admin\//, "").replace(/\//g, "-");
      const shotFilename = `${slug}.png`;
      const shotPath = path.join(shotsDir, shotFilename);
      await page.screenshot({ path: shotPath, fullPage: false });
      const relShot = appDir ? path.relative(appDir, shotPath).replace(/\\/g, "/") : shotPath;

      return { heading, headingMatch, hasAuthError, relShot, isDenied };
    };

    let outcome;
    let timedOut = false;
    let timeoutId;
    try {
      outcome = await Promise.race([
        routeRunner(),
        new Promise((resolve) => {
          timeoutId = setTimeout(() => {
            timedOut = true;
            resolve({ heading: "TIMEOUT_40S", headingMatch: false, hasAuthError: true, relShot: "", isDenied });
          }, 40000);
        }),
      ]);
    } catch (err) {
      outcome = { heading: `ERROR:${err.message}`, headingMatch: false, hasAuthError: true, relShot: "", isDenied };
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }

    const hasErrors = pageErrors.length > 0 || consoleErrors.length > 0 || timedOut;
    const pass = !outcome.hasAuthError && outcome.headingMatch && !hasErrors;
    if (!pass) totalFail++;

    results[route.path] = {
      heading: outcome.heading,
      expectHeading: outcome.isDenied ? "상위 관리자 전용 메뉴입니다" : route.expectHeading,
      pageErrors: [...pageErrors],
      consoleErrors: [...consoleErrors],
      screenshot: outcome.relShot,
      pass,
      ...(outcome.isDenied ? { denied: true } : {}),
    };
  }

  return { routes: results, summary: { total: ROUTES.length, fail: totalFail } };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv.includes("--selftest")) {
    if (ROUTES.length !== 31) {
      console.error(`❌ [routes-all] selftest failed: expected 31 routes, got ${ROUTES.length}`);
      process.exit(1);
    }
    console.log("✅ [routes-all] selftest passed (31 routes defined)");
    process.exit(0);
  }
}
