import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("ST9 — 새 고객 사이트 교체 무결성 검증 (storeSwitch)", () => {
  const baseDir = path.resolve(__dirname, "..");

  it("vercel.json: 3개 source noindex 헤더 존재 및 rewrites '/' -> /index.html", () => {
    const raw = fs.readFileSync(path.join(baseDir, "vercel.json"), "utf8");
    const config = JSON.parse(raw);

    const requiredSources = [
      "/showroom-k7q2m9xa",
      "/(en|ms|th|id|vi|zh|ja)",
      "/(en|ms|th|id|vi|zh|ja)/",
    ];

    for (const src of requiredSources) {
      const headerRule = config.headers?.find((h: any) => h.source === src);
      expect(headerRule, `missing header rule for ${src}`).toBeDefined();
      const noindexHeader = headerRule.headers?.find(
        (hdr: any) => hdr.key === "X-Robots-Tag" && hdr.value === "noindex, nofollow"
      );
      expect(noindexHeader, `missing X-Robots-Tag for ${src}`).toBeDefined();
    }

    const rootRewrite = config.rewrites?.find((r: any) => r.source === "/");
    expect(rootRewrite).toBeDefined();
    expect(rootRewrite.destination).toBe("/index.html");
  });

  it("client/index.html: hreflang 2개(x-default, ko)만 존재 및 옛 3D 문구 부재", () => {
    const html = fs.readFileSync(path.join(baseDir, "client/index.html"), "utf8");
    const hreflangMatches = Array.from(html.matchAll(/hreflang="([^"]+)"/g)).map((m) => m[1]);
    expect(hreflangMatches).toEqual(["x-default", "ko"]);

    expect(html).not.toContain("우리집 렌탈 가이드");
    expect(html).not.toMatch(/3D 공간/);
    expect(html).not.toMatch(/공간을 거닐며/);
    expect(html).toContain("코웨이 공식대리점 온라인 쇼룸 | 렌탈 맞춤 상담");
  });

  it("seoMeta.ts ko 문구가 server/seo/storeSeoData.ts 홈 title/description과 일치", () => {
    const seoMetaCode = fs.readFileSync(path.join(baseDir, "client/src/lib/i18n/seoMeta.ts"), "utf8");
    const storeSeoCode = fs.readFileSync(path.join(baseDir, "server/seo/storeSeoData.ts"), "utf8");

    const seoTitleMatch = seoMetaCode.match(/ko:\s*\{[\s\S]*?title:\s*"([^"]+)"/);
    const seoDescMatch = seoMetaCode.match(/ko:\s*\{[\s\S]*?description:\s*"([^"]+)"/);

    const storeTitleMatch = storeSeoCode.match(/type:\s*"home"[\s\S]*?title:\s*truncate\("([^"]+)"/);
    const storeDescMatch = storeSeoCode.match(/type:\s*"home"[\s\S]*?description:\s*truncate\("([^"]+)"/);

    expect(seoTitleMatch?.[1]).toBeDefined();
    expect(seoDescMatch?.[1]).toBeDefined();
    expect(storeTitleMatch?.[1]).toBeDefined();
    expect(storeDescMatch?.[1]).toBeDefined();

    expect(seoTitleMatch?.[1]).toBe(storeTitleMatch?.[1]);
    expect(seoDescMatch?.[1]).toBe(storeDescMatch?.[1]);
  });

  it("build-sitemap.mjs: LANGUAGES가 ['ko']임", () => {
    const sitemapCode = fs.readFileSync(path.join(baseDir, "scripts/build-sitemap.mjs"), "utf8");
    expect(sitemapCode).toMatch(/const LANGUAGES\s*=\s*\[\s*"ko"\s*\];/);
  });

  it("회원 링크 파일 2곳: /?ref= 및 /?rc= 0개, /m/${encodeURIComponent( 1개씩", () => {
    const adminRefCode = fs.readFileSync(path.join(baseDir, "client/src/pages/AdminReferralPerformance.tsx"), "utf8");
    const leadPanelCode = fs.readFileSync(path.join(baseDir, "client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx"), "utf8");

    expect(adminRefCode).not.toContain("/?ref=");
    expect(adminRefCode).not.toContain("/?rc=");
    const adminMatches = adminRefCode.match(/\/m\/\$\{encodeURIComponent\(/g) || [];
    expect(adminMatches.length).toBe(1);

    expect(leadPanelCode).not.toContain("/?ref=");
    expect(leadPanelCode).not.toContain("/?rc=");
    const leadMatches = leadPanelCode.match(/\/m\/\$\{encodeURIComponent\(/g) || [];
    expect(leadMatches.length).toBe(1);
  });

  it("legacyPath.ts 경로가 vercel.json noindex source와 일치", () => {
    const legacyCode = fs.readFileSync(path.join(baseDir, "client/src/store/legacyPath.ts"), "utf8");
    const legacyMatch = legacyCode.match(/LEGACY_SHOWROOM_PATH\s*=\s*"([^"]+)";/);
    expect(legacyMatch?.[1]).toBeDefined();

    const vercelConfig = JSON.parse(fs.readFileSync(path.join(baseDir, "vercel.json"), "utf8"));
    const rule = vercelConfig.headers?.find((h: any) => h.source === legacyMatch?.[1]);
    expect(rule).toBeDefined();
    const noindex = rule.headers?.find((hdr: any) => hdr.key === "X-Robots-Tag" && hdr.value === "noindex, nofollow");
    expect(noindex).toBeDefined();
  });

  it("client/public/robots.txt 및 llms.txt에 showroom- 0건", () => {
    const robotsTxt = fs.readFileSync(path.join(baseDir, "client/public/robots.txt"), "utf8");
    const llmsTxt = fs.readFileSync(path.join(baseDir, "client/public/llms.txt"), "utf8");

    expect(robotsTxt).not.toContain("showroom-");
    expect(llmsTxt).not.toContain("showroom-");
  });
});
