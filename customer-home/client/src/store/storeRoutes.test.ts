import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("storeRoutes in CustomerApp.tsx", () => {
  const appPath = path.resolve(__dirname, "../CustomerApp.tsx");
  const content = fs.readFileSync(appPath, "utf8");

  const requiredRoutes = [
    "/c/:slug",
    "/product/:id",
    "/benefits",
    "/benefits/:tab",
    "/reviews",
    "/search",
    "/m/:code",
  ];

  it("7개 새 스토어 경로가 모두 CustomerApp.tsx에 선언되어 있음", () => {
    for (const route of requiredRoutes) {
      expect(content).toContain(`path={"${route}"}`);
    }
  });

  it("7개 새 스토어 경로가 모두 /:lang 경로보다 앞에 위치함", () => {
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

  it("루트 및 /:lang이 StoreHome으로 교체되고 /store 리다이렉트와 LEGACY_SHOWROOM_PATH가 등록됨", () => {
    expect(content).toContain(`path={"/"} component={StoreHome}`);
    expect(content).toContain(`path={LEGACY_SHOWROOM_PATH}>{() => <Redirect to="/" />}</Route>`);
    expect(content).toContain(`path={"/:lang"} component={StoreLangHome}`);
    expect(content).toContain(`<Route path={"/store"}>{() => <Redirect to="/" />}</Route>`);
    const legacyIndex = content.indexOf("LEGACY_SHOWROOM_PATH");
    const langIndex = content.indexOf(`path={"/:lang"}`);
    const notFoundIndex = content.indexOf(`path={"/404"}`);
    expect(legacyIndex).toBeGreaterThan(0);
    expect(langIndex).toBeGreaterThan(legacyIndex);
    expect(notFoundIndex).toBeGreaterThan(0);
    expect(notFoundIndex).toBeLessThan(langIndex);
  });

  it("/guide 및 /guide/:slug 경로가 CustomerApp.tsx에 선언되어 있고 /:lang 앞에 위치함", () => {
    expect(content).toContain(`path={"/guide"}`);
    expect(content).toContain(`path={"/guide/:slug"}`);
    expect(content).toContain(`component={StoreGuide}`);

    const langIndex = content.indexOf(`path={"/:lang"}`);
    const guideIndex = content.indexOf(`path={"/guide"}`);
    const guideDetailIndex = content.indexOf(`path={"/guide/:slug"}`);

    expect(guideIndex).toBeGreaterThan(0);
    expect(guideIndex).toBeLessThan(langIndex);
    expect(guideDetailIndex).toBeGreaterThan(0);
    expect(guideDetailIndex).toBeLessThan(langIndex);
  });
});

