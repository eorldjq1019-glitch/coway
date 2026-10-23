import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { buildRouteHeads, transformHtml } from "./build-route-heads.mjs";

describe("PL-C4: build-route-heads script", () => {
  let tempDir;
  let distDir;
  let distPublicDir;

  const mockIndexHtml = `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="원래 메타 설명" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="ko_KR" />
    <meta property="og:title" content="원래 오픈그래프 제목" />
    <meta property="og:description" content="원래 오픈그래프 설명" />
    <meta property="og:image" content="/og-partners.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <title>원래 문서 제목</title>
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "name": "코웨이 더좋은 공식대리점",
      "url": "https://partners.coway.com",
      "description": "내 시간에 맞춰 시작하는 코웨이 더좋은 공식대리점 활동 안내와 상담 신청"
    }
    </script>
    <!-- FAQ_JSONLD_PLACEHOLDER -->
    <script type="application/ld+json" id="faq-jsonld">
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": []
    }
    </script>
  </head>
  <body><div id="root"></div></body>
</html>`;

  beforeAll(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "route-heads-test-"));
    distDir = path.join(tempDir, "dist");
    distPublicDir = path.join(distDir, "public");
    fs.mkdirSync(distPublicDir, { recursive: true });

    fs.writeFileSync(path.join(distDir, "index.html"), mockIndexHtml, "utf-8");
    fs.writeFileSync(path.join(distPublicDir, "index.html"), mockIndexHtml, "utf-8");

    buildRouteHeads({
      distDir,
      distPublicDir,
      baseDistIndexPath: path.join(distDir, "index.html"),
    });
  });

  afterAll(() => {
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("생성 결과에 루트(/) index.html 의 title·canonical·og:url·절대 og:image 가 올바르게 치환된다", () => {
    const rootHtml = fs.readFileSync(path.join(distDir, "index.html"), "utf-8");
    expect(rootHtml).toContain("<title>코웨이 더좋은 공식대리점 | 세컨드잡 활동 신청</title>");
    expect(rootHtml).toContain('<link rel="canonical" href="https://good.cowaygoodlife.kr/" />');
    expect(rootHtml).toContain('<meta property="og:url" content="https://good.cowaygoodlife.kr/" />');
    expect(rootHtml).toContain('<meta property="og:site_name" content="코웨이 더좋은 공식대리점" />');
    expect(rootHtml).toContain('<meta property="og:image" content="https://good.cowaygoodlife.kr/og-partners.png" />');
    expect(rootHtml).toContain('<meta property="og:image:width" content="960" />');
    expect(rootHtml).toContain('<meta property="og:image:height" content="504" />');
    expect(rootHtml).toContain('<meta name="twitter:image" content="https://good.cowaygoodlife.kr/og-partners.png" />');
    expect(rootHtml).not.toContain('<meta name="robots" content="noindex"');
  });

  it("루트 index.html 의 FAQ JSON-LD 주입분(build-jsonld 결과)이 보존된다", () => {
    const rootHtml = fs.readFileSync(path.join(distDir, "index.html"), "utf-8");
    expect(rootHtml).toContain('id="faq-jsonld"');
  });

  it("비루트 경로(/strength) 생성 결과에 경로별 title·canonical 이 반영되고 faq-jsonld 는 제거된다", () => {
    const strengthHtmlPath = path.join(distDir, "strength", "index.html");
    expect(fs.existsSync(strengthHtmlPath)).toBe(true);

    const strengthHtml = fs.readFileSync(strengthHtmlPath, "utf-8");
    expect(strengthHtml).toContain("<title>내 일상에 더하는 네 가지 특장점 | 코웨이 더좋은 공식대리점</title>");
    expect(strengthHtml).toContain('<link rel="canonical" href="https://good.cowaygoodlife.kr/strength" />');
    expect(strengthHtml).toContain('<meta property="og:url" content="https://good.cowaygoodlife.kr/strength" />');
    expect(strengthHtml).not.toContain('id="faq-jsonld"');
    expect(strengthHtml).not.toContain('<meta name="robots" content="noindex"');
  });

  it("noindex 경로(/customer, /apply/complete 등)엔 robots noindex 메타가 삽입된다", () => {
    const customerHtmlPath = path.join(distDir, "customer", "index.html");
    expect(fs.existsSync(customerHtmlPath)).toBe(true);
    const customerHtml = fs.readFileSync(customerHtmlPath, "utf-8");
    expect(customerHtml).toContain('<meta name="robots" content="noindex">');

    const applyCompleteHtmlPath = path.join(distDir, "apply", "complete", "index.html");
    expect(fs.existsSync(applyCompleteHtmlPath)).toBe(true);
    const applyCompleteHtml = fs.readFileSync(applyCompleteHtmlPath, "utf-8");
    expect(applyCompleteHtml).toContain('<meta name="robots" content="noindex">');
    expect(applyCompleteHtml).toContain('<link rel="canonical" href="https://good.cowaygoodlife.kr/apply/complete" />');
  });

  it("dist/public 하위에도 동일하게 정적 html 파일들이 생성된다", () => {
    expect(fs.existsSync(path.join(distPublicDir, "strength", "index.html"))).toBe(true);
    expect(fs.existsSync(path.join(distPublicDir, "apply", "complete", "index.html"))).toBe(true);
  });
});
