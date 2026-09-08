import { describe, it, expect } from "vitest";
import {
  BRANCH_TIERS,
  TIER_LABELS,
  branchSchema,
  mapUnitTypeToTier,
  toBranch,
  buildBranchTree,
  isValidParent,
  type Branch,
} from "./branchTypes";

describe("branchTypes 조직 계층 및 트리 검증 (D1)", () => {
  const sampleBranches: Branch[] = [
    { id: "hq-1", name: "코웨이 본사", tier: "headquarters", code: "HQ01", parentId: null, active: true },
    { id: "br-gangnam", name: "강남지점", tier: "branch", code: "BR_GN", parentId: "hq-1", active: true },
    { id: "br-mapo", name: "마포지점", tier: "branch", code: "BR_MP", parentId: "hq-1", active: true },
    { id: "ag-yeoksam", name: "역삼대리점", tier: "agency", code: "AG_YS", parentId: "br-gangnam", active: true },
  ];

  it("1. 트리 구성(본사 1 + 지점 2 + 대리점 1)", () => {
    const tree = buildBranchTree(sampleBranches);
    expect(tree).toHaveLength(1);
    expect(tree[0].id).toBe("hq-1");
    expect(tree[0].children).toHaveLength(2);

    const gangnam = tree[0].children.find((c) => c.id === "br-gangnam");
    expect(gangnam).toBeDefined();
    expect(gangnam?.children).toHaveLength(1);
    expect(gangnam?.children[0].id).toBe("ag-yeoksam");

    const mapo = tree[0].children.find((c) => c.id === "br-mapo");
    expect(mapo).toBeDefined();
    expect(mapo?.children).toHaveLength(0);
  });

  it("2. 자기 자신을 부모로 → false", () => {
    expect(isValidParent(sampleBranches, "hq-1", "hq-1")).toBe(false);
    expect(isValidParent(sampleBranches, "br-gangnam", "br-gangnam")).toBe(false);
    expect(isValidParent(sampleBranches, "ag-yeoksam", "ag-yeoksam")).toBe(false);
  });

  it("3. 자기 자손을 부모로 → false (순환 방지)", () => {
    // hq-1의 자손은 br-gangnam, br-mapo, ag-yeoksam
    expect(isValidParent(sampleBranches, "hq-1", "br-gangnam")).toBe(false);
    expect(isValidParent(sampleBranches, "hq-1", "ag-yeoksam")).toBe(false);
    // br-gangnam의 자손은 ag-yeoksam
    expect(isValidParent(sampleBranches, "br-gangnam", "ag-yeoksam")).toBe(false);
  });

  it("4. 정상 부모 지정 → true", () => {
    // 최상위(null) 지정은 항상 유효
    expect(isValidParent(sampleBranches, "ag-yeoksam", null)).toBe(true);
    // ag-yeoksam의 부모를 br-mapo로 변경
    expect(isValidParent(sampleBranches, "ag-yeoksam", "br-mapo")).toBe(true);
    // br-gangnam의 부모를 hq-1로 유지
    expect(isValidParent(sampleBranches, "br-gangnam", "hq-1")).toBe(true);
    // 존재하지 않는 부모 ID는 false
    expect(isValidParent(sampleBranches, "ag-yeoksam", "non-existent")).toBe(false);
  });

  it("5. unitType 매핑 및 toBranch 헬퍼", () => {
    expect(mapUnitTypeToTier("headquarters")).toBe("headquarters");
    expect(mapUnitTypeToTier("branch")).toBe("branch");
    expect(mapUnitTypeToTier("partner")).toBe("agency");
    expect(mapUnitTypeToTier("dealer")).toBe("agency");

    const converted = toBranch({
      id: "test-1",
      name: "테스트 대리점",
      unitType: "dealer",
      code: "TEST_D1",
      parentId: "br-gangnam",
      active: 1,
    });
    expect(converted.tier).toBe("agency");
    expect(converted.active).toBe(true);
    expect(branchSchema.safeParse(converted).success).toBe(true);
  });
});
