import { describe, it, expect } from "vitest";
import { NAV_GROUPS, matchesNavSearch, ROLE_RANK } from "@/lib/adminNavGroups";
import { normalizeRole } from "@shared/roles";
import { DEVELOPER_SECTIONS } from "./developerSections";
import { ADMIN_BASE, adminPath } from "./adminPath";

describe("Admin Navigation Groups (FX-R3 & IA1 & NAV1)", () => {
  it("그룹 순서 id가 [today, showroom, partners, operations, super_admin] 5개여야 한다", () => {
    const groupIds = NAV_GROUPS.map((g) => g.id);
    expect(groupIds).toEqual(["today", "showroom", "partners", "operations", "super_admin"]);
  });

  it("어떤 그룹도 항목 9개 초과가 없어야 한다", () => {
    for (const group of NAV_GROUPS) {
      expect(group.items.length).toBeLessThanOrEqual(9);
    }
  });

  it("상담원(agent)에게 보이는 항목이 [오늘 지점 현황, 내 상담 목록, 상담 관리, 장팀장렌탈 현황, 장팀장렌탈 지원자] 순서여야 한다", () => {
    const agentRank = ROLE_RANK["agent"] ?? 1;
    const agentVisibleItems = NAV_GROUPS
      .filter((g) => agentRank >= (ROLE_RANK[g.minRole] ?? 1))
      .flatMap((g) => g.items.filter((item) => agentRank >= (ROLE_RANK[item.minRole] ?? 1)))
      .map((item) => item.label);

    expect(agentVisibleItems).toEqual([
      "오늘 지점 현황",
      "내 상담 목록",
      "상담 관리",
      "장팀장렌탈 현황",
      "장팀장렌탈 지원자",
    ]);
  });

  it("'추천인 실적·정산' 항목의 minRole === 'manager' 이고 menuId === 'partnerReferrals'", () => {
    const partnersGroup = NAV_GROUPS.find((g) => g.id === "partners");
    const referralItem = partnersGroup?.items.find((i) => i.href.includes("/partner-referrals"));
    expect(referralItem).toBeDefined();
    expect(referralItem?.minRole).toBe("manager");
    expect(referralItem?.menuId).toBe("partnerReferrals");
  });

  it("장팀장렌탈 그룹 항목이 4개여야 한다", () => {
    const partnersGroup = NAV_GROUPS.find((g) => g.id === "partners");
    expect(partnersGroup).toBeDefined();
    expect(partnersGroup?.items.length).toBe(4);
  });

  it("모든 href 중복이 없어야 한다", () => {
    const allHrefs = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href));
    const uniqueHrefs = new Set(allHrefs);
    expect(allHrefs.length).toBe(uniqueHrefs.size);
  });

  it("'캠페인' 검색 시 장팀장렌탈 운영 항목이 검색되어야 한다 (matchesNavSearch 순수 함수)", () => {
    const partnersGroup = NAV_GROUPS.find((g) => g.id === "partners");
    const partnerHubItem = partnersGroup?.items.find((i) => i.href.includes("/partner-hub"));
    expect(partnerHubItem).toBeDefined();
    if (!partnerHubItem) throw new Error("partnerHubItem not found");
    expect(matchesNavSearch(partnerHubItem, "캠페인")).toBe(true);
    expect(matchesNavSearch(partnerHubItem, "존재하지않는검색어")).toBe(false);
  });

  it("개발자 그룹 항목이 6개이고 href가 /developer/:section 패턴에 매칭되며 셸 섹션과 일치해야 한다", () => {
    const devGroup = NAV_GROUPS.find((g) => g.id === "super_admin");
    expect(devGroup).toBeDefined();
    expect(devGroup?.items.length).toBe(6);

    const devPattern = new RegExp(`^${ADMIN_BASE}/developer/([a-zA-Z0-9_-]+)$`);
    const matchedSections: string[] = [];

    for (const item of devGroup!.items) {
      const match = item.href.match(devPattern);
      expect(match, `Item href ${item.href} must match /developer/:section pattern`).not.toBeNull();
      const sectionName = match![1];
      expect(DEVELOPER_SECTIONS).toContain(sectionName);
      matchedSections.push(sectionName);
    }

    expect(matchedSections).toEqual(["integrations", "seo", "home", "safety", "features", "monitoring"]);
  });

  it("president 계정에는 개발자 그룹이 노출되지 않아야 한다", () => {
    const presidentRank = ROLE_RANK[normalizeRole("president")] ?? 0;
    const devGroup = NAV_GROUPS.find((g) => g.id === "super_admin");
    expect(devGroup).toBeDefined();
    const devRank = ROLE_RANK[devGroup!.minRole] ?? 0;
    expect(presidentRank < devRank).toBe(true);
  });

  it("role 'developer' 계정은 super_admin으로 정규화되어 개발자 그룹이 노출되어야 한다", () => {
    const normalizedRole = normalizeRole("developer");
    expect(normalizedRole).toBe("super_admin");
    const devRank = ROLE_RANK[normalizedRole] ?? 0;
    const devGroup = NAV_GROUPS.find((g) => g.id === "super_admin");
    expect(devGroup).toBeDefined();
    expect(devRank >= (ROLE_RANK[devGroup!.minRole] ?? 0)).toBe(true);
  });

  it("운영 설정 그룹의 시스템 설정 이름이 '고객 문구·운영 기준'이어야 한다", () => {
    const opsGroup = NAV_GROUPS.find((g) => g.id === "operations");
    expect(opsGroup).toBeDefined();
    expect(opsGroup?.title).toBe("운영 설정");
    const systemItem = opsGroup?.items.find((i) => i.href === adminPath("/system"));
    expect(systemItem).toBeDefined();
    expect(systemItem?.label).toBe("고객 문구·운영 기준");
  });

  it("showroom 그룹의 제목이 '고객 사이트'이고 항목 순서가 고객 화면 순서여야 한다", () => {
    const showroomGroup = NAV_GROUPS.find((g) => g.id === "showroom");
    expect(showroomGroup).toBeDefined();
    expect(showroomGroup?.title).toBe("고객 사이트");
    const labels = showroomGroup?.items.map((i) => i.label);
    expect(labels).toEqual(["고객 사이트 관리", "제품 관리", "고객 혜택·추천 설정"]);
  });

  it("이미지 자산 라이브러리 및 태그 사전 항목이 메뉴에 존재하지 않아야 한다", () => {
    const allHrefs = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href));
    expect(allHrefs).not.toContain(adminPath("/assets"));
    expect(allHrefs).not.toContain(adminPath("/tags"));
  });

  it("각 그룹 항목에 정의된 소제목(section)이 규격대로 지정되어 있어야 한다", () => {
    const todayGroup = NAV_GROUPS.find((g) => g.id === "today");
    expect(todayGroup?.title).toBe("업무");
    expect(todayGroup?.items.map((i) => i.section)).toEqual(["상담", "상담", "상담", "실적"]);

    const showroomGroup = NAV_GROUPS.find((g) => g.id === "showroom");
    expect(showroomGroup?.items.map((i) => i.section)).toEqual(["화면·제품", "화면·제품", "혜택"]);

    const partnersGroup = NAV_GROUPS.find((g) => g.id === "partners");
    expect(partnersGroup?.items.map((i) => i.section)).toEqual(["현황", "지원자", "실적·정산", "운영"]);

    const opsGroup = NAV_GROUPS.find((g) => g.id === "operations");
    expect(opsGroup?.items.map((i) => i.section)).toEqual([
      "현황",
      "조직·권한", "조직·권한", "조직·권한",
      "가격·문구", "가격·문구", "가격·문구",
      "고객 정보·기록", "고객 정보·기록",
    ]);

    const devGroup = NAV_GROUPS.find((g) => g.id === "super_admin");
    expect(devGroup?.items.map((i) => i.section)).toEqual(["연동", "연동", "운영", "운영", "운영", "운영"]);
  });
});
