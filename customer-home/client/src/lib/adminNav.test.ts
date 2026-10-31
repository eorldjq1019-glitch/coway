import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { NAV_GROUPS, ROLE_RANK } from "@/components/admin/AdminNavAccordion";
import { ADMIN_BASE, adminPath } from "@/lib/adminPath";

describe("Admin Navigation Hierarchy and Routes (M42a)", () => {
  it("NAV_GROUPS의 모든 href가 App.tsx 라우트에 존재해야 한다", () => {
    const appTsxPath = path.resolve(__dirname, "../AdminApp.tsx");
    const appTsxContent = fs.readFileSync(appTsxPath, "utf-8");

    // Extract all Route paths from App.tsx (e.g. path={"/admin/..."})
    const routeRegex = /path=\{?(?:adminPath\((?:["']([^"']*)["'])?\)|(ADMIN_BASE)|["']([^"']+)["'])\}?/g;
    const registeredPaths = new Set<string>();
    let match: RegExpExecArray | null;
    while ((match = routeRegex.exec(appTsxContent)) !== null) {
      if (match[1] !== undefined) registeredPaths.add(adminPath(match[1]));
      else if (match[2]) registeredPaths.add(ADMIN_BASE);
      else if (match[3]) registeredPaths.add(match[3]);
    }

    const allHrefs = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href));

    for (const href of allHrefs) {
      const isDevRoute = href.startsWith(adminPath("/developer/"));
      const isCovered =
        registeredPaths.has(href) ||
        (isDevRoute && registeredPaths.has(adminPath("/developer/:section")));
      expect(
        isCovered,
        `Route for menu href ${href} must be registered in App.tsx`
      ).toBe(true);
    }
  });

  it("각 그룹의 minRole은 소속 항목들의 minRole 이하이어야 한다 (접근 권한 일관성)", () => {
    for (const group of NAV_GROUPS) {
      const groupRank = ROLE_RANK[group.minRole] ?? 1;
      for (const item of group.items) {
        const itemRank = ROLE_RANK[item.minRole] ?? 1;
        expect(
          groupRank,
          `Group [${group.id}] minRole (${group.minRole}=${groupRank}) must be <= item [${item.label}] minRole (${item.minRole}=${itemRank})`
        ).toBeLessThanOrEqual(itemRank);
      }
    }
  });

  it("president 역할로 필터링했을 때 직원 권한 승인(/admin/approvals)이 포함되어야 한다", () => {
    const presidentRank = ROLE_RANK["president"]; // 3

    // Filter groups and items visible to president
    const visibleGroups = NAV_GROUPS.filter(
      (g) => presidentRank >= (ROLE_RANK[g.minRole] ?? 1)
    );

    const visibleItems = visibleGroups.flatMap((g) =>
      g.items.filter((item) => presidentRank >= (ROLE_RANK[item.minRole] ?? 1))
    );

    const hasApprovals = visibleItems.some((i) => i.href === adminPath("/approvals"));
    expect(hasApprovals, "president must be able to see /admin/approvals menu").toBe(true);

    const opsGroup = visibleGroups.find((g) => g.id === "operations");
    expect(opsGroup, "operations group must be visible to president").toBeDefined();
    expect(opsGroup?.items.some((i) => i.href === adminPath("/approvals"))).toBe(true);
  });

  it("지점 관리(/admin/branches)를 포함한 관리자 라우트가 NAV_GROUPS에 등록되어 있어야 한다 (CL-N1)", () => {
    const allHrefs = new Set(NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href)));
    expect(allHrefs.has(adminPath("/branches")), "NAV_GROUPS must include /admin/branches").toBe(true);

    const appTsxPath = path.resolve(__dirname, "../AdminApp.tsx");
    const appTsxContent = fs.readFileSync(appTsxPath, "utf-8");

    const routeRegex = /path=\{?(?:adminPath\((?:["']([^"']*)["'])?\)|(ADMIN_BASE))\}?/g;
    const adminRoutes = new Set<string>();
    let match: RegExpExecArray | null;
    while ((match = routeRegex.exec(appTsxContent)) !== null) {
      if (match[1] !== undefined) adminRoutes.add(adminPath(match[1]));
      else if (match[2]) adminRoutes.add(ADMIN_BASE);
    }

    // 허브 탭 렌더링(/admin/partner-hub), 단일 로그인 예외 및 서브에셋/리다이렉트 예외
    // 장팀장렌탈 6개 화면은 운영 허브 탭으로 진입(FX-R3)
    const allowedExceptions = new Set([
      adminPath("/login"),
      adminPath("/staff-approvals"),
      adminPath("/audit"),
      adminPath("/assets"),
      adminPath("/tags"),
      adminPath("/partner-content"),
      adminPath("/partner-frontend"),
      adminPath("/partner-campaigns"),
      adminPath("/partner-messages"),
      adminPath("/partner-analytics"),
      adminPath("/partner-settings"),
      adminPath("/developer-console"),
      adminPath("/developer/:section"),
      adminPath("/callcenter"),
    ]);

    for (const route of adminRoutes) {
      if (allowedExceptions.has(route)) continue;
      expect(
        allHrefs.has(route),
        `Route ${route} in App.tsx must exist in NAV_GROUPS`
      ).toBe(true);
    }
  });
});

