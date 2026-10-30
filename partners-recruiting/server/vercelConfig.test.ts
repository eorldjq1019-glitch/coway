import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const partnersRoot = path.resolve(__dirname, "..");
const vercelConfigPath = path.join(partnersRoot, "vercel.json");

function readVercelConfig(): Record<string, any> {
  const raw = fs.readFileSync(vercelConfigPath, "utf-8");
  return JSON.parse(raw);
}

describe("partners-recruiting vercel.json configuration integrity", () => {
  it("functions의 모든 키는 실제 존재하는 서버리스 함수 파일과 매칭되어야 한다", () => {
    const config = readVercelConfig();
    expect(config.functions).toBeDefined();

    const functionKeys = Object.keys(config.functions || {});
    expect(functionKeys.length).toBeGreaterThan(0);

    for (const pattern of functionKeys) {
      const matches = fs.globSync(pattern, { cwd: partnersRoot });
      expect(
        matches.length,
        `vercel.json functions 패턴 "${pattern}"에 매칭되는 파일이 없습니다.`,
      ).toBeGreaterThan(0);
    }
  });

  it("api/**/*.ts 패턴은 실제 진입점 api/index.ts와 매칭되어야 한다", () => {
    const config = readVercelConfig();
    const pattern = "api/**/*.ts";
    expect(config.functions[pattern]).toBeDefined();

    const matches = fs.globSync(pattern, { cwd: partnersRoot }).map((p) => p.replace(/\\/g, "/"));
    expect(matches).toContain("api/index.ts");
  });

  it("Hobby 플랜 배포 실패 방지: crons 키가 완전히 부재해야 한다", () => {
    const config = readVercelConfig();
    expect(config.crons).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(config, "crons")).toBe(false);
  });

  it("Vercel npm 단일화: 폴더에 락파일이 정확히 1개(package-lock.json)여야 하며 pnpm-lock.yaml이 부재해야 한다", () => {
    const lockCandidates = [
      "package-lock.json",
      "pnpm-lock.yaml",
      "yarn.lock",
      "bun.lockb",
      "bun.lock",
    ];
    const existingLockfiles = lockCandidates.filter((file) =>
      fs.existsSync(path.join(partnersRoot, file)),
    );

    expect(existingLockfiles).toEqual(["package-lock.json"]);
    expect(existingLockfiles.length).toBe(1);
    expect(fs.existsSync(path.join(partnersRoot, "pnpm-lock.yaml"))).toBe(false);
  });

  it("Vercel npm 단일화: package.json에 packageManager 필드가 부재해야 한다", () => {
    const pkgPath = path.join(partnersRoot, "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    expect(pkg.packageManager).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(pkg, "packageManager")).toBe(false);
  });

  it("CSP connect-src 에 Sentry ingest 도메인이 허용되어 있어야 한다 (PL-B7c-6)", () => {
    const config = readVercelConfig();
    const headers = config.headers?.[0]?.headers || [];
    const csp = headers.find((h: any) => h.key === "Content-Security-Policy")?.value || "";

    const connectSrcMatch = csp.match(/connect-src\s+([^;]+)/);
    expect(connectSrcMatch).toBeTruthy();
    const connectSrc = connectSrcMatch ? connectSrcMatch[1] : "";

    expect(connectSrc).toContain("https://*.ingest.sentry.io");
    expect(connectSrc).toContain("https://*.ingest.us.sentry.io");
  });

  it("CSP script-src 및 connect-src 에 GA4 / GTM 출처가 허용되어 있어야 한다 (PL-C1c)", () => {
    const config = readVercelConfig();
    const headers = config.headers?.[0]?.headers || [];
    const csp = headers.find((h: any) => h.key === "Content-Security-Policy")?.value || "";

    const scriptSrcMatch = csp.match(/script-src\s+([^;]+)/);
    expect(scriptSrcMatch).toBeTruthy();
    const scriptSrc = scriptSrcMatch ? scriptSrcMatch[1] : "";
    expect(scriptSrc).toContain("https://www.googletagmanager.com");

    const connectSrcMatch = csp.match(/connect-src\s+([^;]+)/);
    expect(connectSrcMatch).toBeTruthy();
    const connectSrc = connectSrcMatch ? connectSrcMatch[1] : "";

    expect(connectSrc).toContain("https://*.google-analytics.com");
    expect(connectSrc).toContain("https://*.analytics.google.com");
    expect(connectSrc).toContain("https://www.googletagmanager.com");
  });

  it("CSP script-src 및 connect-src 에 Meta Pixel 출처가 허용되어 있어야 한다 (PL-MP1)", () => {
    const config = readVercelConfig();
    const headers = config.headers?.[0]?.headers || [];
    const csp = headers.find((h: any) => h.key === "Content-Security-Policy")?.value || "";

    const scriptSrcMatch = csp.match(/script-src\s+([^;]+)/);
    expect(scriptSrcMatch).toBeTruthy();
    const scriptSrc = scriptSrcMatch ? scriptSrcMatch[1] : "";
    expect(scriptSrc).toContain("https://connect.facebook.net");

    const connectSrcMatch = csp.match(/connect-src\s+([^;]+)/);
    expect(connectSrcMatch).toBeTruthy();
    const connectSrc = connectSrcMatch ? connectSrcMatch[1] : "";

    expect(connectSrc).toContain("https://www.facebook.com");
    expect(connectSrc).toContain("https://connect.facebook.net");
  });

  it("PL-C4: vercel.json에 noindex 경로별 X-Robots-Tag 헤더가 올바르게 설정되어 있어야 한다", () => {
    const config = readVercelConfig();
    const headersList: Array<{ source: string; headers: Array<{ key: string; value: string }> }> = config.headers || [];

    const expectedSources = [
      "/campaign/(.*)",
      "/customer",
      "/survey",
      "/apply/complete",
      "/404",
    ];

    for (const expectedSource of expectedSources) {
      const entry = headersList.find((h) => h.source === expectedSource);
      expect(entry, `vercel.json headers must include source "${expectedSource}"`).toBeDefined();

      const noindexHeader = entry?.headers?.find(
        (hdr) => hdr.key === "X-Robots-Tag" && hdr.value === "noindex",
      );
      expect(
        noindexHeader,
        `source "${expectedSource}" must specify X-Robots-Tag: noindex`,
      ).toBeDefined();
    }
  });

  it("PL-C4: robots.txt에 /customer, /survey Disallow가 없고 /api Disallow와 절대 URL Sitemap이 설정되어 있어야 한다", () => {
    const robotsPath = path.join(partnersRoot, "client", "public", "robots.txt");
    const robotsContent = fs.readFileSync(robotsPath, "utf-8");

    expect(robotsContent).not.toMatch(/Disallow:\s*\/customer/);
    expect(robotsContent).not.toMatch(/Disallow:\s*\/survey/);
    expect(robotsContent).not.toMatch(/Disallow:\s*\/apply\/complete/);

    expect(robotsContent).toMatch(/Disallow:\s*\/api/);
    expect(robotsContent).toContain("Sitemap: https://good.cowaygoodlife.kr/sitemap.xml");
  });

  it("PL-C3: vercel.json rewrites 화면 경로 및 마지막 catch-all 규칙 검증", () => {
    const config = readVercelConfig();
    const rewrites: Array<{ source: string; destination: string }> = config.rewrites || [];
    expect(rewrites.length).toBeGreaterThan(0);

    const lastRule = rewrites[rewrites.length - 1];
    expect(lastRule.source).toBe("/(.*)");
    expect(lastRule.destination).toBe("/api/index.ts");

    const appRoutes = [
      "/",
      "/strength",
      "/tools",
      "/customer",
      "/campaign/sample-slug",
      "/survey",
      "/apply",
      "/apply/complete",
      "/privacy",
      "/terms",
      "/404",
    ];

    for (const route of appRoutes) {
      const matched = rewrites.find((r) => new RegExp(`^${r.source}$`).test(route));
      expect(matched, `route ${route} not matched`).toBeDefined();
      expect(matched, `route ${route} matched catch-all`).not.toBe(lastRule);
      expect(matched?.destination).toBe("/index.html");
    }

    const matchCampaignX = rewrites.find((r) => new RegExp(`^${r.source}$`).test("/campaign/x"));
    expect(matchCampaignX?.destination).toBe("/index.html");

    const matchCampaignXY = rewrites.find((r) => new RegExp(`^${r.source}$`).test("/campaign/x/y"));
    expect(matchCampaignXY).toBe(lastRule);

    const matchApi = rewrites.find((r) => new RegExp(`^${r.source}$`).test("/api/no-such"));
    expect(matchApi?.destination).toBe("/api/index.ts");
    expect(matchApi).not.toBe(lastRule);
  });
});
