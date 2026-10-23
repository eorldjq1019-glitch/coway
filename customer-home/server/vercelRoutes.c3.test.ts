import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LEGACY_SHOWROOM_PATH } from "../client/src/store/legacyPath.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const customerHomeRoot = path.resolve(__dirname, "..");
const vercelJsonPath = path.join(customerHomeRoot, "vercel.json");
const customerAppPath = path.join(customerHomeRoot, "client/src/CustomerApp.tsx");

interface RewriteRule {
  source: string;
  destination: string;
}

function readRewrites(): RewriteRule[] {
  const raw = fs.readFileSync(vercelJsonPath, "utf-8");
  const parsed = JSON.parse(raw);
  return parsed.rewrites || [];
}

export function matchVercelRewrite(
  rawPath: string,
  rewrites: RewriteRule[]
): RewriteRule | null {
  let p = rawPath;
  try {
    p = decodeURIComponent(rawPath);
  } catch {
    p = rawPath;
  }
  for (const rule of rewrites) {
    const regex = new RegExp(`^${rule.source}$`);
    if (regex.test(p)) {
      return rule;
    }
  }
  return null;
}

describe("PL-C3 customer-home vercelRoutes.c3.test.ts", () => {
  it("CustomerApp.tsx 라우트를 전수 추출하여 각 화면 경로가 마지막 catch-all 전에 매칭됨을 검증", () => {
    const appSource = fs.readFileSync(customerAppPath, "utf-8");
    const routeRegex = /<Route\s+path=\{?["']?([^"'>}\s]+)["']?\}?/g;
    const extractedPaths: string[] = [];
    let match: RegExpExecArray | null;

    while ((match = routeRegex.exec(appSource)) !== null) {
      let rawRoute = match[1];
      if (rawRoute === "LEGACY_SHOWROOM_PATH") {
        rawRoute = LEGACY_SHOWROOM_PATH;
      }
      extractedPaths.push(rawRoute);
    }

    // 추출 건수와 기대 경로 단언 (0건 추출로 인한 허위 패스 차단)
    expect(extractedPaths.length).toBeGreaterThanOrEqual(30);
    expect(extractedPaths).toContain("/");
    expect(extractedPaths).toContain("/r/:token");
    expect(extractedPaths).toContain("/plan/:token");
    expect(extractedPaths).toContain("/confirm/:token");
    expect(extractedPaths).toContain("/confirm");
    expect(extractedPaths).toContain("/my-consultation/:token");
    expect(extractedPaths).toContain("/partner/p/:token");
    expect(extractedPaths).toContain("/privacy");
    expect(extractedPaths).toContain("/terms");
    expect(extractedPaths).toContain("/store");
    expect(extractedPaths).toContain("/c/:slug");
    expect(extractedPaths).toContain("/product/:id");
    expect(extractedPaths).toContain("/benefits/:tab");
    expect(extractedPaths).toContain("/benefits");
    expect(extractedPaths).toContain("/reviews");
    expect(extractedPaths).toContain("/search");
    expect(extractedPaths).toContain("/m/:code");
    expect(extractedPaths).toContain("/guide/:slug");
    expect(extractedPaths).toContain("/guide");
    expect(extractedPaths).toContain(LEGACY_SHOWROOM_PATH);
    expect(extractedPaths).toContain("/:lang/privacy");
    expect(extractedPaths).toContain("/:lang/terms");
    expect(extractedPaths).toContain("/promo");
    expect(extractedPaths).toContain("/:lang/promo");
    expect(extractedPaths).toContain("/p/:slug");
    expect(extractedPaths).toContain("/:lang/p/:slug");
    expect(extractedPaths).toContain("/:lang/r/:token");
    expect(extractedPaths).toContain("/:lang/my-consultation/:token");
    expect(extractedPaths).toContain("/:lang/partner/p/:token");
    expect(extractedPaths).toContain("/home-preview");
    expect(extractedPaths).toContain("/404");
    expect(extractedPaths).toContain("/:lang");

    const rewrites = readRewrites();
    expect(rewrites.length).toBeGreaterThan(0);

    const lastRule = rewrites[rewrites.length - 1];
    expect(lastRule.source).toBe("/(.*)");
    expect(lastRule.destination).toBe("/api/index.ts");

    // google / naver 확인 파일 규칙이 마지막 catch-all보다 앞
    const googleIdx = rewrites.findIndex((r) => r.source === "/(google[0-9a-f]+\\.html)");
    const naverIdx = rewrites.findIndex((r) => r.source === "/(naver[0-9a-f]+\\.html)");
    const lastCatchAllIdx = rewrites.length - 1;
    expect(googleIdx).toBeGreaterThanOrEqual(0);
    expect(naverIdx).toBeGreaterThanOrEqual(0);
    expect(googleIdx).toBeLessThan(lastCatchAllIdx);
    expect(naverIdx).toBeLessThan(lastCatchAllIdx);

    // 각 화면 경로를 평가: 토큰을 샘플 값으로 치환했을 때 마지막 catch-all이 아닌 규칙에 걸려야 함
    for (const route of extractedPaths) {
      const samplePath = route
        .replace("/:lang", "/en")
        .replace(":token", "sample-token")
        .replace(":slug", "sample-slug")
        .replace(":id", "sample-id")
        .replace(":tab", "sample-tab")
        .replace(":code", "sample-code");

      const matchedRule = matchVercelRewrite(samplePath, rewrites);
      expect(
        matchedRule,
        `경로 ${samplePath} (원형: ${route}) 에 매칭되는 rewrite 규칙이 없습니다.`
      ).not.toBeNull();

      expect(
        matchedRule,
        `화면 경로 ${samplePath} 가 마지막 catch-all (/api/index.ts)로 떨어져 404가 됩니다.`
      ).not.toBe(lastRule);
    }
  });

  it("추가 단언: /plan 및 언어 경로 Vercel 매칭 규칙 검증", () => {
    const rewrites = readRewrites();
    const lastRule = rewrites[rewrites.length - 1];

    // /plan/abc 200 규칙 (destination is /index.html)
    const planValid = matchVercelRewrite("/plan/abc", rewrites);
    expect(planValid).not.toBeNull();
    expect(planValid).not.toBe(lastRule);
    expect(planValid?.destination).toBe("/index.html");

    // /plan/a/b, /plan/, /plan/a%2Fb 는 catch-all (404)
    expect(matchVercelRewrite("/plan/a/b", rewrites)).toBe(lastRule);
    expect(matchVercelRewrite("/plan/", rewrites)).toBe(lastRule);
    expect(matchVercelRewrite("/plan/a%2Fb", rewrites)).toBe(lastRule);

    // /en/privacy 언어 규칙 (200), /en/no-such catch-all (404)
    const enPrivacy = matchVercelRewrite("/en/privacy", rewrites);
    expect(enPrivacy).not.toBeNull();
    expect(enPrivacy).not.toBe(lastRule);
    expect(enPrivacy?.destination).toBe("/$1/index.html");

    expect(matchVercelRewrite("/en/no-such", rewrites)).toBe(lastRule);

    // 7개 언어 각각 /xx 와 /xx/ -> 언어 규칙 (200)
    const langs = ["en", "ms", "th", "id", "vi", "zh", "ja"];
    for (const l of langs) {
      const matchBare = matchVercelRewrite(`/${l}`, rewrites);
      expect(matchBare, `/${l} 언어 규칙 매칭 실패`).not.toBeNull();
      expect(matchBare).not.toBe(lastRule);
      expect(matchBare?.destination).toBe("/$1/index.html");

      const matchSlash = matchVercelRewrite(`/${l}/`, rewrites);
      expect(matchSlash, `/${l}/ 언어 규칙 매칭 실패`).not.toBeNull();
      expect(matchSlash).not.toBe(lastRule);
      expect(matchSlash?.destination).toBe("/$1/index.html");
    }
  });
});
