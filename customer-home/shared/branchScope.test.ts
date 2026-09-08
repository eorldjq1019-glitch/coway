import { describe, it, expect } from "vitest";
import { resolveBranchScope, type BranchScopeNode } from "./branchScope.js";

describe("resolveBranchScope 지점 스코프 해석기", () => {
  const mockBranches: BranchScopeNode[] = [
    { id: "hq", parentId: null },
    { id: "branch-gangnam", parentId: "hq" },
    { id: "agency-yeoksam", parentId: "branch-gangnam" },
    { id: "agency-samseong", parentId: "branch-gangnam" },
    { id: "branch-busan", parentId: "hq" },
    { id: "agency-seomyeon", parentId: "branch-busan" },
  ];

  it("사장(president) 권한은 전 지점 접근(all)을 반환한다", () => {
    const scope = resolveBranchScope(
      { role: "president", branchId: "hq" },
      mockBranches,
    );
    expect(scope).toEqual({ kind: "all" });
  });

  it("개발자/총괄(super_admin) 권한은 전 지점 접근(all)을 반환한다", () => {
    const scope = resolveBranchScope(
      { role: "super_admin", branchId: null },
      mockBranches,
    );
    expect(scope).toEqual({ kind: "all" });
  });

  it("지점장(branch_manager)은 자기 지점 + 하위 대리점 2개 전체를 반환한다", () => {
    const scope = resolveBranchScope(
      { role: "branch_manager", branchId: "branch-gangnam" },
      mockBranches,
    );
    expect(scope.kind).toBe("only");
    if (scope.kind === "only") {
      expect(scope.ids).toHaveLength(3);
      expect(scope.ids).toContain("branch-gangnam");
      expect(scope.ids).toContain("agency-yeoksam");
      expect(scope.ids).toContain("agency-samseong");
      expect(scope.ids).not.toContain("branch-busan");
    }
  });

  it("상담원(agent) 및 팀장(manager)은 자기 지점만 반환한다", () => {
    const agentScope = resolveBranchScope(
      { role: "agent", branchId: "branch-gangnam" },
      mockBranches,
    );
    expect(agentScope).toEqual({ kind: "only", ids: ["branch-gangnam"] });

    const managerScope = resolveBranchScope(
      { role: "manager", branchId: "agency-yeoksam" },
      mockBranches,
    );
    expect(managerScope).toEqual({ kind: "only", ids: ["agency-yeoksam"] });
  });

  it("소속 없음(branchId 미지정)은 빈 배열을 반환하며 gangnam으로 폴백하지 않는다", () => {
    const nullBranchScope = resolveBranchScope(
      { role: "agent", branchId: null },
      mockBranches,
    );
    expect(nullBranchScope).toEqual({ kind: "only", ids: [] });
    if (nullBranchScope.kind === "only") {
      expect(nullBranchScope.ids).not.toContain("gangnam");
    }

    const undefinedBranchScope = resolveBranchScope(
      { role: "branch_manager", branchId: undefined },
      mockBranches,
    );
    expect(undefinedBranchScope).toEqual({ kind: "only", ids: [] });

    const nullUserScope = resolveBranchScope(null, mockBranches);
    expect(nullUserScope).toEqual({ kind: "only", ids: [] });
  });

  it("조직도에 순환 참조가 존재해도 무한루프에 빠지지 않고 안전하게 종료된다", () => {
    const cyclicBranches: BranchScopeNode[] = [
      { id: "node-a", parentId: "node-b" },
      { id: "node-b", parentId: "node-a" },
      { id: "node-child", parentId: "node-a" },
    ];

    const scope = resolveBranchScope(
      { role: "branch_manager", branchId: "node-a" },
      cyclicBranches,
    );
    expect(scope.kind).toBe("only");
    if (scope.kind === "only") {
      expect(scope.ids).toContain("node-a");
      expect(scope.ids).toContain("node-b");
      expect(scope.ids).toContain("node-child");
    }
  });
});
