import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";

describe("PL-C8: partners-recruiting sitemap verification", () => {
  const sitemapPath = path.resolve(__dirname, "../client/public/sitemap.xml");
  const appPath = path.resolve(__dirname, "../client/src/App.tsx");

  it("sitemap.xml의 모든 <loc>가 https://good.cowaygoodlife.kr로 시작하고 지정된 6개 경로와 일치해야 한다", () => {
    expect(fs.existsSync(sitemapPath)).toBe(true);
    const content = fs.readFileSync(sitemapPath, "utf8");

    const locMatches = [...content.matchAll(/<loc>(.*?)<\/loc>/g)];
    expect(locMatches.length).toBe(6);

    const baseOrigin = "https://good.cowaygoodlife.kr";
    const expectedPaths = new Set([
      "/",
      "/strength",
      "/tools",
      "/apply",
      "/privacy",
      "/terms",
    ]);

    const actualPaths = new Set<string>();

    for (const match of locMatches) {
      const loc = match[1].trim();
      expect(loc.startsWith(baseOrigin)).toBe(true);

      const subPath = loc.slice(baseOrigin.length) || "/";
      actualPaths.add(subPath);
    }

    expect(actualPaths).toEqual(expectedPaths);
    expect(actualPaths.has("/features")).toBe(false);
    expect(actualPaths.has("/survey")).toBe(false);
    expect(actualPaths.has("/customer")).toBe(false);
    expect(actualPaths.has("/campaign")).toBe(false);
  });

  it("sitemap.xml의 모든 경로가 App.tsx 라우트 목록에 존재해야 한다", () => {
    expect(fs.existsSync(appPath)).toBe(true);
    const appContent = fs.readFileSync(appPath, "utf8");

    const routeMatches = [...appContent.matchAll(/<Route\s+path=["']([^"']+)["']/g)];
    const appRoutes = new Set(routeMatches.map((m) => m[1]));

    const sitemapContent = fs.readFileSync(sitemapPath, "utf8");
    const locMatches = [...sitemapContent.matchAll(/<loc>(.*?)<\/loc>/g)];
    const baseOrigin = "https://good.cowaygoodlife.kr";

    for (const match of locMatches) {
      const loc = match[1].trim();
      const subPath = loc.slice(baseOrigin.length) || "/";
      expect(appRoutes.has(subPath)).toBe(true);
    }
  });
});
