import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("storeQaFixes test (ST9C QA Fixes Verification)", () => {
  const rootDir = path.resolve(__dirname, "../../..");

  it("HomeHeroSection에 bg-neutral-900 있고 bg-muted/20 없음", () => {
    const heroPath = path.resolve(__dirname, "sections/HomeHeroSection.tsx");
    const heroCode = fs.readFileSync(heroPath, "utf8");
    expect(heroCode).toContain("bg-neutral-900");
    expect(heroCode).not.toContain("bg-muted/20");
  });

  it("StoreHeader.tsx와 StoreSearch.tsx에 absolute right-0 top-0 0회", () => {
    const headerCode = fs.readFileSync(path.resolve(__dirname, "StoreHeader.tsx"), "utf8");
    const searchCode = fs.readFileSync(path.resolve(__dirname, "pages/StoreSearch.tsx"), "utf8");
    expect(headerCode).not.toContain("absolute right-0 top-0");
    expect(searchCode).not.toContain("absolute right-0 top-0");
  });

  it("CustomerApp.tsx에서 /404 인덱스 < /:lang 인덱스, StoreLangHome 정의에 LANGUAGES 사용", () => {
    const appCode = fs.readFileSync(path.resolve(__dirname, "../CustomerApp.tsx"), "utf8");
    const notFoundIndex = appCode.indexOf(`path={"/404"}`);
    const langIndex = appCode.indexOf(`path={"/:lang"}`);
    expect(notFoundIndex).toBeGreaterThan(0);
    expect(langIndex).toBeGreaterThan(0);
    expect(notFoundIndex).toBeLessThan(langIndex);
    expect(appCode).toContain("StoreLangHome");
    expect(appCode).toContain("LANGUAGES");
  });

  it("adminTokens.css에 --admin-warning: #b45309", () => {
    const tokensCode = fs.readFileSync(path.resolve(__dirname, "../pages/adminTokens.css"), "utf8");
    expect(tokensCode).toContain("--admin-warning: #b45309;");
  });

  it("PartnerOnboardingQuestWidget.tsx에 #9ca3af 0회", () => {
    const widgetCode = fs.readFileSync(
      path.resolve(__dirname, "../components/admin/PartnerOnboardingQuestWidget.tsx"),
      "utf8"
    );
    expect(widgetCode).not.toContain("#9ca3af");
  });

  it("write-safe-storeSite.mjs의 배너 등록에 visible: false, store.reviews에 trpcCall 0회", () => {
    const scenarioCode = fs.readFileSync(
      path.resolve(rootDir, "scripts/admin-qa/scenarios/write-safe-storeSite.mjs"),
      "utf8"
    );
    expect(scenarioCode).toContain("visible: false");
    expect(scenarioCode).not.toContain('trpcCall(page, "store.reviews"');
  });
});
