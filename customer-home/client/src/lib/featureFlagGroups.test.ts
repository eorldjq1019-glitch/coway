import { describe, expect, it } from "vitest";
import { groupFlagsByCategory, groupToggleConfirm } from "./featureFlagGroups";

interface TestFlag {
  key: string;
  category?: string | null;
}

describe("FLAGGROUP1 groupFlagsByCategory", () => {
  it("keeps fixed category order and preserves input order within each group", () => {
    const input: TestFlag[] = [
      { key: "a", category: "SYSTEM" },
      { key: "b", category: "PARTNERS" },
      { key: "c", category: "COMMERCE" },
      { key: "d", category: "PARTNERS" },
    ];
    const groups = groupFlagsByCategory(input);
    expect(groups.map((g) => g.category)).toEqual(["COMMERCE", "PARTNERS", "SYSTEM"]);
    expect(groups.map((g) => g.label)).toEqual(["상담·견적", "파트너스", "시스템"]);
    expect(groups.find((g) => g.category === "PARTNERS")?.flags.map((f) => f.key)).toEqual(["b", "d"]);
  });

  it("orders all five known categories consistently", () => {
    const input: TestFlag[] = [
      { key: "1", category: "SHOWROOM" },
      { key: "2", category: "SYSTEM" },
      { key: "3", category: "AI_CTI" },
      { key: "4", category: "PARTNERS" },
      { key: "5", category: "COMMERCE" },
    ];
    const groups = groupFlagsByCategory(input);
    expect(groups.map((g) => g.category)).toEqual(["COMMERCE", "AI_CTI", "PARTNERS", "SHOWROOM", "SYSTEM"]);
  });

  it("places unknown categories after known ones sorted alphabetically", () => {
    const input: TestFlag[] = [
      { key: "x", category: "ZETA" },
      { key: "y", category: "ALPHA" },
      { key: "z", category: "SYSTEM" },
    ];
    const groups = groupFlagsByCategory(input);
    expect(groups.map((g) => g.category)).toEqual(["SYSTEM", "ALPHA", "ZETA"]);
    expect(groups.find((g) => g.category === "ALPHA")?.label).toBe("ALPHA");
  });

  it("places null, empty, or missing category into OTHER at the end with label 기타", () => {
    const input: TestFlag[] = [
      { key: "n1", category: null },
      { key: "n2", category: "" },
      { key: "n3" },
      { key: "q", category: "AI_CTI" },
    ];
    const groups = groupFlagsByCategory(input);
    expect(groups.map((g) => g.category)).toEqual(["AI_CTI", "OTHER"]);
    const other = groups.find((g) => g.category === "OTHER");
    expect(other?.label).toBe("기타");
    expect(other?.flags).toHaveLength(3);
  });

  it("returns empty array for empty input and preserves total item count", () => {
    expect(groupFlagsByCategory([])).toEqual([]);
    const input: TestFlag[] = [
      { key: "a", category: "SYSTEM" },
      { key: "b", category: "PARTNERS" },
      { key: "c", category: "COMMERCE" },
      { key: "d", category: "PARTNERS" },
    ];
    const groups = groupFlagsByCategory(input);
    const total = groups.reduce((sum, g) => sum + g.flags.length, 0);
    expect(total).toBe(4);
  });
  it("MENUFLAG1: puts menu groups after the five feature groups in sidebar order with 메뉴 labels", () => {
    const groups = groupFlagsByCategory([{ category: "MENU_partners" }, { category: "SYSTEM" }, { category: "MENU_today" }]);
    expect(groups.map((g) => g.category)).toEqual(["SYSTEM", "MENU_today", "MENU_partners"]);
    expect(groups.map((g) => g.label)).toEqual(["시스템", "메뉴 · 업무", "메뉴 · 장팀장렌탈"]);
  });
});

describe("FLAGBULK1 groupToggleConfirm", () => {
  const flags = [
    { key: "a", name: "가", isEnabled: true },
    { key: "b", name: "나", isEnabled: false },
    { key: "c", name: "다", isEnabled: false },
  ];

  it("lists only flags that will change", () => {
    const res = groupToggleConfirm("시스템", flags, true);
    expect(res).not.toBeNull();
    expect(res?.keys).toEqual(["b", "c"]);
    expect(res?.title).toBe("시스템 스위치를 모두 켤까요?");
    expect(res?.description).toContain("켜질 항목 2개: 나, 다");
    expect(res?.confirmLabel).toBe("모두 켜기");
  });

  it("off wording", () => {
    const res = groupToggleConfirm("시스템", flags, false);
    expect(res).not.toBeNull();
    expect(res?.keys).toEqual(["a"]);
    expect(res?.title).toBe("시스템 스위치를 모두 끌까요?");
    expect(res?.description).toContain("꺼질 항목 1개: 가");
    expect(res?.confirmLabel).toBe("모두 끄기");
  });

  it("returns null when nothing changes", () => {
    expect(groupToggleConfirm("시스템", [{ key: "a", name: "가", isEnabled: true }], true)).toBeNull();
  });
});
