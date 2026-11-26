import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROUTE_HEADS, SITE_URL } from "../shared/routeHeads";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

describe("PL-C4: ROUTE_HEADS and SEO integrity", () => {
  it("SITE_URL must equal https://good.cowaygoodlife.kr", () => {
    expect(SITE_URL).toBe("https://good.cowaygoodlife.kr");
  });

  it("ROUTE_HEADS matches App.tsx static routes bidirectionally", () => {
    const appTsxPath = path.join(rootDir, "client", "src", "App.tsx");
    const appTsxContent = fs.readFileSync(appTsxPath, "utf-8");

    const routeRegex = /<Route\s+path="([^"]+)"/g;
    const appRoutes: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = routeRegex.exec(appTsxContent)) !== null) {
      const routePath = match[1];
      if (!routePath.includes(":")) {
        appRoutes.push(routePath);
      }
    }

    const routeHeadPaths = ROUTE_HEADS.map((r) => r.path);

    // ROUTE_HEADS 의 모든 path 가 App.tsx 라우트에 있음
    for (const p of routeHeadPaths) {
      expect(appRoutes, `ROUTE_HEADS path ${p} must exist in App.tsx`).toContain(p);
    }

    // App.tsx 의 정적 라우트가 모두 ROUTE_HEADS 에 있음
    for (const p of appRoutes) {
      expect(routeHeadPaths, `App.tsx static route ${p} must exist in ROUTE_HEADS`).toContain(p);
    }

    expect(routeHeadPaths.length).toBe(appRoutes.length);
  });

  it("Each route head entry has non-empty title and description", () => {
    for (const route of ROUTE_HEADS) {
      expect(route.title.trim().length, `title for ${route.path} must not be empty`).toBeGreaterThan(0);
      expect(route.description.trim().length, `description for ${route.path} must not be empty`).toBeGreaterThan(0);
      if (route.path !== "/") {
        expect(route.title).toContain("장팀장렌탈");
      }
    }
  });

  it("Noindex is correctly flagged on designated internal routes", () => {
    const noindexPaths = ROUTE_HEADS.filter((r) => r.noindex).map((r) => r.path).sort();
    expect(noindexPaths).toEqual(["/404", "/apply/complete", "/customer", "/survey", "/v2", "/v3"]);
  });

  it("Generated files have faq-jsonld only on root and absent on non-root routes", async () => {
    const { transformHtml } = await import("../scripts/build-route-heads.mjs");
    const sampleHtml = `<!doctype html><html><head>
<title>Default Title</title>
<meta name="description" content="Default Desc" />
<meta property="og:title" content="Default Title" />
<meta property="og:description" content="Default Desc" />
<meta property="og:image" content="/og-jtj.jpg" />
<!-- FAQ_JSONLD_PLACEHOLDER -->
<script type="application/ld+json" id="faq-jsonld">{"@context":"https://schema.org","@type":"FAQPage"}</script>
</head><body><div id="root"></div></body></html>`;

    const rootResult = transformHtml(sampleHtml, ROUTE_HEADS.find((r) => r.path === "/")!, SITE_URL);
    expect(rootResult).toContain('id="faq-jsonld"');

    const strengthRoute = ROUTE_HEADS.find((r) => r.path === "/strength")!;
    const strengthResult = transformHtml(sampleHtml, strengthRoute, SITE_URL);
    expect(strengthResult).not.toContain('id="faq-jsonld"');
  });
});
