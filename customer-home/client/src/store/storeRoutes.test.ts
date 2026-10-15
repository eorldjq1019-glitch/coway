import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("storeRoutes in CustomerApp.tsx", () => {
  const appPath = path.resolve(__dirname, "../CustomerApp.tsx");
  const content = fs.readFileSync(appPath, "utf8");

  const requiredRoutes = [
    "/store",
    "/c/:slug",
    "/product/:id",
    "/benefits",
    "/benefits/:tab",
    "/reviews",
    "/search",
    "/m/:code",
  ];

  it("8개 새 스토어 경로가 모두 CustomerApp.tsx에 선언되어 있음", () => {
    for (const route of requiredRoutes) {
      expect(content).toContain(`path={"${route}"}`);
    }
  });

  it("8개 새 스토어 경로가 모두 /:lang 경로보다 앞에 위치함", () => {
    const langIndex = content.indexOf(`path={"/:lang"}`);
    expect(langIndex).toBeGreaterThan(0);

    for (const route of requiredRoutes) {
      const routeIndex = content.indexOf(`path={"${route}"}`);
      expect(routeIndex).toBeGreaterThan(0);
      expect(routeIndex).toBeLessThan(langIndex);
    }
  });

  it("/ 및 /r/:token 경로는 유지되고 있음", () => {
    expect(content).toContain(`path={"/"}`);
    expect(content).toContain(`path={"/r/:token"}`);
  });
});
