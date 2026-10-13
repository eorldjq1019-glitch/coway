import { describe, it, expect } from "vitest";
import { NAV_GROUPS, matchesNavSearch, ROLE_RANK } from "@/components/admin/AdminNavAccordion";

describe("Admin Navigation Groups (FX-R3)", () => {
  it("그룹 순서 id가 [today, marketing, showroom, partners, operations, super_admin] 이어야 한다", () => {
    const groupIds = NAV_GROUPS.map((g) => g.id);
    expect(groupIds).toEqual(["today", "marketing", "showroom", "partners", "operations", "super_admin"]);
  });

  it("어떤 그룹도 항목 7개 초과가 없어야 한다", () => {
    for (const group of NAV_GROUPS) {
      expect(group.items.length).toBeLessThanOrEqual(7);
    }
  });

  it("상담원(agent)에게 보이는 항목이 [지점 총괄 관제, 상담원 인박스, 상담 관리, 세컨드잡 리드, 추천인 실적 & 정산] 순서여야 한다", () => {
    const agentRank = ROLE_RANK["agent"] ?? 1;
    const agentVisibleItems = NAV_GROUPS
      .filter((g) => agentRank >= (ROLE_RANK[g.minRole] ?? 1))
      .flatMap((g) => g.items.filter((item) => agentRank >= (ROLE_RANK[item.minRole] ?? 1)))
      .map((item) => item.label);

    expect(agentVisibleItems).toEqual([
      "지점 총괄 관제",
      "상담원 인박스",
      "상담 관리",
      "세컨드잡 리드",
      "추천인 실적 & 정산",
    ]);
  });

  it("세컨드잡 그룹 항목이 3개여야 한다", () => {
    const partnersGroup = NAV_GROUPS.find((g) => g.id === "partners");
    expect(partnersGroup).toBeDefined();
    expect(partnersGroup?.items.length).toBe(3);
  });

  it("모든 href 중복이 없어야 한다", () => {
    const allHrefs = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href));
    const uniqueHrefs = new Set(allHrefs);
    expect(allHrefs.length).toBe(uniqueHrefs.size);
  });

  it("'캠페인' 검색 시 세컨드잡 운영 항목이 검색되어야 한다 (matchesNavSearch 순수 함수)", () => {
    const partnersGroup = NAV_GROUPS.find((g) => g.id === "partners");
    const partnerHubItem = partnersGroup?.items.find((i) => i.href.includes("/partner-hub"));
    expect(partnerHubItem).toBeDefined();
    if (!partnerHubItem) throw new Error("partnerHubItem not found");
    expect(matchesNavSearch(partnerHubItem, "캠페인")).toBe(true);
    expect(matchesNavSearch(partnerHubItem, "존재하지않는검색어")).toBe(false);
  });
});
