import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  extractAppRoutes,
  extractNavRoutes,
  checkRbacParity,
} from "./check-rbac-parity.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const baseDir = path.resolve(__dirname, "..");

describe("check-rbac-parity", () => {
  it("extractAppRoutes: adminPath, ADMIN_BASE, 옛 문자열 형식 모두 추출", () => {
    const sample = `
      <Route path={adminPath("/products")} component={() => <AdminProtected minRole="manager"><AdminProductCatalog /></AdminProtected>} />
      <Route path={ADMIN_BASE} component={() => <AdminProtected minRole="agent"><AdminDashboard /></AdminProtected>} />
      <Route path="/admin/legacy" component={() => <AdminProtected minRole="president"><Legacy /></AdminProtected>} />
    `;
    const routes = extractAppRoutes(sample);
    expect(routes).toEqual([
      { path: "/admin/products", minRole: "manager" },
      { path: "/admin", minRole: "agent" },
      { path: "/admin/legacy", minRole: "president" },
    ]);
  });

  it("extractAppRoutes: menuId 라우트 및 숨은 경로(menuId + minRole) 수집", () => {
    const sample = `
      <Route path={adminPath("/audit-logs")}><AdminProtected menuId="auditLogs"><AdminAuditLogs /></AdminProtected></Route>
      <Route path={adminPath("/products")}><AdminProtected menuId="products"><AdminProductCatalog /></AdminProtected></Route>
      <Route path={adminPath("/partner-content")}><AdminProtected menuId="partnerHub" minRole="manager"><AdminPartnerContent /></AdminProtected></Route>
      <Route path={ADMIN_BASE + "/store-site/home-editor"}><AdminProtected menuId="storeSite" minRole="president"><AdminHomeEditor /></AdminProtected></Route>
    `;
    const routes = extractAppRoutes(sample);
    expect(routes).toEqual([
      { path: "/admin/audit-logs", minRole: "president" },
      { path: "/admin/products", minRole: "manager" },
      { path: "/admin/partner-content", minRole: "manager" },
      { path: "/admin/store-site/home-editor", minRole: "president" },
    ]);
  });

  it("extractNavRoutes: adminPath, ADMIN_BASE, 옛 문자열 형식 모두 추출", () => {
    const sample = `
      { href: adminPath("/inbox"), minRole: "agent" },
      { href: ADMIN_BASE, minRole: "agent" },
      { href: "/admin/legacy", minRole: "president" },
    `;
    const routes = extractNavRoutes(sample);
    expect(routes).toEqual([
      { href: "/admin/inbox", minRole: "agent" },
      { href: "/admin", minRole: "agent" },
      { href: "/admin/legacy", minRole: "president" },
    ]);
  });

  it("실제 AdminApp.tsx 및 adminNavGroups.ts 에서 각각 10개 이상 추출", () => {
    const appFile = path.join(baseDir, "client/src/AdminApp.tsx");
    const navFile = path.join(baseDir, "client/src/lib/adminNavGroups.ts");

    const appContent = fs.readFileSync(appFile, "utf-8");
    const navContent = fs.readFileSync(navFile, "utf-8");

    const appRoutes = extractAppRoutes(appContent);
    const navRoutes = extractNavRoutes(navContent);

    expect(appRoutes.length).toBeGreaterThanOrEqual(10);
    expect(navRoutes.length).toBeGreaterThanOrEqual(10);
  });

  it("9개짜리 가짜 입력이면 FAIL (경로 추출 실패 — 가짜 통과 방지)", () => {
    const nineAppRoutes = Array.from({ length: 9 }, (_, i) => ({
      path: `/admin/route${i}`,
      minRole: "agent",
    }));
    const tenNavRoutes = Array.from({ length: 10 }, (_, i) => ({
      href: `/admin/route${i}`,
      minRole: "agent",
    }));

    const res1 = checkRbacParity(null, {
      appRoutes: nineAppRoutes,
      navRoutes: tenNavRoutes,
    });
    expect(res1.some((v) => v.includes("경로 추출 실패 — 가짜 통과 방지"))).toBe(true);

    const res2 = checkRbacParity(null, {
      appRoutes: tenNavRoutes.map((n) => ({ path: n.href, minRole: n.minRole })),
      navRoutes: nineAppRoutes.map((a) => ({ href: a.path, minRole: a.minRole })),
    });
    expect(res2.some((v) => v.includes("경로 추출 실패 — 가짜 통과 방지"))).toBe(true);
  });
});
