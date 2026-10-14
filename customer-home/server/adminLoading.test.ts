import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("FX-UX8 Admin Loading Screen Verification", () => {
  const rootDir = path.resolve(__dirname, "..");
  const appPath = path.join(rootDir, "client/src/AdminApp.tsx");
  const authPath = path.join(rootDir, "client/src/pages/AdminAuth.tsx");
  const loadingScreenPath = path.join(rootDir, "client/src/components/admin/AdminLoadingScreen.tsx");
  const loadingCssPath = path.join(rootDir, "client/src/components/admin/AdminLoadingScreen.css");
  const preloadPath = path.join(rootDir, "client/src/lib/adminPreload.ts");

  // ① App.tsx 에 AdminLoadingScreen 과 ADMIN_BASE 경로 분기
  it("App.tsx imports AdminLoadingScreen and branches on ADMIN_BASE", () => {
    const appContent = fs.readFileSync(appPath, "utf-8");
    expect(appContent).toContain("AdminLoadingScreen");
    expect(appContent).toContain("ADMIN_BASE");
    expect(appContent).toMatch(/location\.startsWith\(ADMIN_BASE\)/);
  });

  // ② AdminAuth.tsx 에 checkingLogin·checkingPermission 문자열이 없고 AdminLoadingScreen·lastAuthUser·preloadAdminPages 가 있음
  it("AdminAuth.tsx has no checkingLogin/checkingPermission and contains AdminLoadingScreen, lastAuthUser, preloadAdminPages", () => {
    const authContent = fs.readFileSync(authPath, "utf-8");
    expect(authContent).not.toContain("checkingLogin");
    expect(authContent).not.toContain("checkingPermission");
    expect(authContent).toContain("AdminLoadingScreen");
    expect(authContent).toContain("lastAuthUser");
    expect(authContent).toContain("preloadAdminPages");
  });

  // ③ AdminLoadingScreen.tsx 에 admin-theme·admin-shell-dark·admin-shell-green·role="status"
  it("AdminLoadingScreen.tsx contains admin-theme, admin-shell-dark, admin-shell-green, and role status", () => {
    const screenContent = fs.readFileSync(loadingScreenPath, "utf-8");
    expect(screenContent).toContain("admin-theme");
    expect(screenContent).toContain("admin-shell-dark");
    expect(screenContent).toContain("admin-shell-green");
    expect(screenContent).toContain('role="status"');
  });

  // ④ AdminLoadingScreen.css 에 animation 과 prefers-reduced-motion
  it("AdminLoadingScreen.css contains animation and prefers-reduced-motion", () => {
    const cssContent = fs.readFileSync(loadingCssPath, "utf-8");
    expect(cssContent).toContain("animation");
    expect(cssContent).toContain("prefers-reduced-motion");
  });

  // ⑤ adminPreload.ts 의 import 경로 개수 == App.tsx 의 lazy(() => import("./pages/Admin 개수 − 1
  it("adminPreload.ts imports match App.tsx Admin lazy page imports excluding AdminAuth", () => {
    const appContent = fs.readFileSync(appPath, "utf-8");
    const preloadContent = fs.readFileSync(preloadPath, "utf-8");

    const appMatches = [...appContent.matchAll(/lazy\(\(\) => import\("\.\/pages\/(Admin[A-Za-z0-9_-]+)"\)/g)].map(
      (m) => m[1],
    );
    const appSetWithoutAuth = new Set(appMatches.filter((name) => name !== "AdminAuth"));

    const preloadMatches = [...preloadContent.matchAll(/import\("\.\.\/pages\/(Admin[A-Za-z0-9_-]+)"\)/g)].map(
      (m) => m[1],
    );
    const preloadSet = new Set(preloadMatches);

    // AdminAuth 두 줄은 한 파일이므로 App 의 AdminAuth import 2줄을 빼고 셈
    expect(preloadMatches.length).toBe(appMatches.length - 2);
    expect(preloadMatches.length).toBe(appSetWithoutAuth.size);
    expect(preloadSet).toEqual(appSetWithoutAuth);
  });
});
