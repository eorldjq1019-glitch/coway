import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SEL } from "../selectors.mjs";

export const ROUTES = [
  { path: "/admin/login", kind: "aux", expectHeading: "관리자 로그인" },
  { path: "/admin", kind: "page", expectHeading: "지점 실시간 총괄 관제탑" },
  { path: "/admin/products", kind: "page", expectHeading: "제품 마스터 관리" },
  { path: "/admin/scenes", kind: "page", expectHeading: "실사 배치 편집" },
  { path: "/admin/assets", kind: "page", expectHeading: "이미지 자산 보관함" },
  { path: "/admin/audit", kind: "aux", expectHeading: "시스템 보안 감사 로그" },
  { path: "/admin/audit-logs", kind: "page", expectHeading: "시스템 보안 감사 로그" },
  { path: "/admin/developer-console", kind: "page", expectHeading: "개발자 기능 제어 센터" },
  { path: "/admin/tags", kind: "page", expectHeading: "제품 운영 태그 사전" },
  { path: "/admin/approvals", kind: "page", expectHeading: "지점 관리자 승인 & 역할 관리 센터" },
  { path: "/admin/branches", kind: "page", expectHeading: "지점·조직도 관리" },
  { path: "/admin/operations", kind: "page", expectHeading: "지점 자동화 & 태그 운영 관제 센터" },
  { path: "/admin/inbox", kind: "page", expectHeading: "상담원 인박스" },
  { path: "/admin/customers", kind: "page", expectHeading: "상담 전환 및 시스템 운영 관리" },
  { path: "/admin/marketing-consents", kind: "page", expectHeading: "마케팅 수신 동의자 관리" },
  { path: "/admin/callcenter", kind: "page", expectHeading: "AI 콜센터 & CTI 관제 (데모)" },
  { path: "/admin/growth", kind: "page", expectHeading: "패키지 프로모션 & 결합 혜택 운영" },
  { path: "/admin/partner-leads", kind: "page", expectHeading: "파트너스 지원자 관리" },
  { path: "/admin/partner-referrals", kind: "page", expectHeading: "추천인 실적 & 3.3% 세무 정산" },
  { path: "/admin/partner-hub", kind: "page", expectHeading: "파트너스 리크루팅 & 운영 설정 허브" },
  { path: "/admin/partner-content", kind: "page", expectHeading: "파트너스 콘텐츠 스튜디오" },
  { path: "/admin/partner-frontend", kind: "page", expectHeading: "파트너스 프론트엔드 콘텐츠 관리자" },
  { path: "/admin/partner-campaigns", kind: "page", expectHeading: "추천 캠페인·전환 분석" },
  { path: "/admin/partner-messages", kind: "page", expectHeading: "자동 발송 준비" },
  { path: "/admin/partner-analytics", kind: "page", expectHeading: "파트너스 운영 분석" },
  { path: "/admin/partner-settings", kind: "page", expectHeading: "파트너스 사이트 설정" },
  { path: "/admin/visitors", kind: "page", expectHeading: "방문자 행동 분석" },
  { path: "/admin/reports", kind: "page", expectHeading: "성과 분석 & 전환 퍼널 리포트" },
  { path: "/admin/pricing-rules", kind: "page", expectHeading: "전역 가격 규칙 및 특판 코드 관리" },
  { path: "/admin/legal", kind: "page", expectHeading: "약관 관리" },
  { path: "/admin/system", kind: "page", expectHeading: "시스템 운영 설정" },
];

export async function runRoutesAll({ page, base, shotsDir, pageErrors, consoleErrors, appDir }) {
  fs.mkdirSync(shotsDir, { recursive: true });
  const results = {};
  let totalFail = 0;

  for (const route of ROUTES) {
    pageErrors.length = 0;
    consoleErrors.length = 0;

    const routeRunner = async () => {
      const url = `${base}${route.path}`;
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });

      if (route.kind === "aux") {
        await page.waitForTimeout(1000);
        return {
          heading: `REDIRECT:${page.url()}`,
          headingMatch: true,
          hasAuthError: false,
          relShot: "",
        };
      }

      const sel = `${SEL[route.path]?.heading || "h1"}, h1, h2, [role="heading"], .admin-breadcrumb strong`;
      try {
        await page.locator(sel).first().waitFor({ state: "visible", timeout: 15000 });
      } catch {}
      await page.waitForTimeout(1500);

      const bodyText = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ");
      const hasAuthError = /관리자 로그인|권한이 없|403/.test(bodyText);

      const headings = await page.locator(sel).allInnerTexts();
      const matched = headings.find((h) => h.trim().includes(route.expectHeading));
      const heading = matched ? matched.trim() : (headings[0]?.trim() || "");
      const headingMatch = Boolean(matched);

      const slug = route.path === "/admin"
        ? "admin"
        : route.path.replace(/^\/admin\//, "").replace(/\//g, "-");
      const shotFilename = `${slug}.png`;
      const shotPath = path.join(shotsDir, shotFilename);
      await page.screenshot({ path: shotPath, fullPage: false });
      const relShot = appDir ? path.relative(appDir, shotPath).replace(/\\/g, "/") : shotPath;

      return { heading, headingMatch, hasAuthError, relShot };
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
            resolve({
              heading: "TIMEOUT_40S",
              headingMatch: false,
              hasAuthError: true,
              relShot: "",
            });
          }, 40000);
        }),
      ]);
    } catch (err) {
      outcome = {
        heading: `ERROR:${err.message}`,
        headingMatch: false,
        hasAuthError: true,
        relShot: "",
      };
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }

    const hasErrors = pageErrors.length > 0 || consoleErrors.length > 0 || timedOut;
    const pass = !outcome.hasAuthError && outcome.headingMatch && !hasErrors;
    if (!pass) totalFail++;

    results[route.path] = {
      heading: outcome.heading,
      expectHeading: route.expectHeading,
      pageErrors: [...pageErrors],
      consoleErrors: [...consoleErrors],
      screenshot: outcome.relShot,
      pass,
    };
  }

  return {
    routes: results,
    summary: {
      total: ROUTES.length,
      fail: totalFail,
    },
  };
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
