import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("AdminApp Routes — Developer Route Order and Redirect Guard", () => {
  it("AdminApp.tsx에서 /developer-console 리다이렉트 선언이 /developer/:section보다 앞에 위치해야 한다", () => {
    const appTsxPath = path.resolve(__dirname, "../AdminApp.tsx");
    const appTsxContent = fs.readFileSync(appTsxPath, "utf-8");

    const consoleIndex = appTsxContent.indexOf('adminPath("/developer-console")');
    const sectionIndex = appTsxContent.indexOf('adminPath("/developer/:section")');

    expect(consoleIndex).toBeGreaterThan(-1);
    expect(sectionIndex).toBeGreaterThan(-1);
    expect(consoleIndex).toBeLessThan(sectionIndex);
  });

  it("/developer-console 라우트는 /developer/home으로 replace 리다이렉트되어야 한다", () => {
    const appTsxPath = path.resolve(__dirname, "../AdminApp.tsx");
    const appTsxContent = fs.readFileSync(appTsxPath, "utf-8");

    expect(appTsxContent).toMatch(
      /<Route\s+path=\{adminPath\("\/developer-console"\)\}\s+component=\{[^}]*Redirect\s+to=\{adminPath\("\/developer\/home"\)\}\s+replace[^}]*\}\s*\/>/
    );
  });

  it("/developer/:section 라우트는 super_admin minRole로 보호되어야 한다", () => {
    const appTsxPath = path.resolve(__dirname, "../AdminApp.tsx");
    const appTsxContent = fs.readFileSync(appTsxPath, "utf-8");

    expect(appTsxContent).toMatch(
      /<Route\s+path=\{adminPath\("\/developer\/:section"\)\}\s+component=\{[^}]*AdminProtected\s+minRole="super_admin"/
    );
  });
});
