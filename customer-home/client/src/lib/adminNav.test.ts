import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { NAV_GROUPS, ROLE_RANK } from "@/components/admin/AdminNavAccordion";

describe("Admin Navigation Hierarchy and Routes (M42a)", () => {
  it("NAV_GROUPS의 모든 href가 App.tsx 라우트에 존재해야 한다", () => {
    const appTsxPath = path.resolve(__dirname, "../App.tsx");
    const appTsxContent = fs.readFileSync(appTsxPath, "utf-8");

    // Extract all Route paths from App.tsx (e.g. path={"/admin/..."})
    const routeRegex = /path=\{?["']([^"']+)["']\}?/g;
    const registeredPaths = new Set<string>();
    let match: RegExpExecArray | null;
    while ((match = routeRegex.exec(appTsxContent)) !== null) {
      registeredPaths.add(match[1]);
    }

    const allHrefs = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href));

    for (const href of allHrefs) {
      expect(
        registeredPaths.has(href),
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

    const hasApprovals = visibleItems.some((i) => i.href === "/admin/approvals");
    expect(hasApprovals, "president must be able to see /admin/approvals menu").toBe(true);

    const opsGroup = visibleGroups.find((g) => g.id === "operations");
    expect(opsGroup, "operations group must be visible to president").toBeDefined();
    expect(opsGroup?.items.some((i) => i.href === "/admin/approvals")).toBe(true);
  });
});
