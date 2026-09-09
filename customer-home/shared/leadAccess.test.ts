import { describe, it, expect } from "vitest";
import { canAccessLead } from "./leadAccess.js";

describe("canAccessLead — 6개 분기 전수 검증", () => {
  // ── 1. president / super_admin ──────────────────────────────────────────────
  it("1a. president는 leadBranchId가 없어도 허용된다 (1번이 3번보다 먼저)", () => {
    const result = canAccessLead({
      actorRole: "president",
      actorOpenId: "user-president",
      actorBranchId: null,
      leadBranchId: null,
      leadAssigneeId: null,
    });
    expect(result.allowed).toBe(true);
  });

  it("1b. super_admin은 다른 지점 리드도 허용된다", () => {
    const result = canAccessLead({
      actorRole: "super_admin",
      actorOpenId: "user-super",
      actorBranchId: "branch-A",
      leadBranchId: "branch-B",
      leadAssigneeId: null,
    });
    expect(result.allowed).toBe(true);
  });

  // ── 2. 계정에 지점 없음 → 거부 ────────────────────────────────────────────
  it("2. actorBranchId가 없는 계정은 거부된다", () => {
    const result = canAccessLead({
      actorRole: "agent",
      actorOpenId: "user-agent",
      actorBranchId: null,
      leadBranchId: "branch-A",
      leadAssigneeId: "user-agent",
    });
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("소속 지점이 지정되지 않은 계정");
  });

  it("2b. actorBranchId가 undefined인 계정도 거부된다", () => {
    const result = canAccessLead({
      actorRole: "manager",
      actorOpenId: "user-mgr",
      // actorBranchId 생략 = undefined
      leadBranchId: "branch-A",
    });
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("소속 지점이 지정되지 않은 계정");
  });

  // ── 3. 리드에 지점 없음 → 거부 ────────────────────────────────────────────
  it("3. 상담원이 leadBranchId 없는 리드에 접근하면 거부된다 (← 핵심 구멍)", () => {
    const result = canAccessLead({
      actorRole: "agent",
      actorOpenId: "user-agent",
      actorBranchId: "branch-A",
      leadBranchId: null,
      leadAssigneeId: "user-agent",
    });
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("지점이 지정되어 있지 않습니다");
  });

  it("3b. manager도 leadBranchId 없는 리드에 접근하면 거부된다", () => {
    const result = canAccessLead({
      actorRole: "manager",
      actorOpenId: "user-mgr",
      actorBranchId: "branch-A",
      leadBranchId: undefined,
    });
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("지점이 지정되어 있지 않습니다");
  });

  // ── 4. 다른 지점 → 거부 ────────────────────────────────────────────────────
  it("4. 상담원(branch=A) + 리드(branch=B) → 거부", () => {
    const result = canAccessLead({
      actorRole: "agent",
      actorOpenId: "user-agent",
      actorBranchId: "branch-A",
      leadBranchId: "branch-B",
      leadAssigneeId: "user-agent",
    });
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("다른 지점");
  });

  it("4b. 팀장(branch=A) + 리드(branch=B) → 거부 (④ 뚫린 지점)", () => {
    const result = canAccessLead({
      actorRole: "manager",
      actorOpenId: "user-mgr",
      actorBranchId: "branch-A",
      leadBranchId: "branch-B",
    });
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("다른 지점");
  });

  // ── 5. manager / branch_manager → 같은 지점 전건 허용 ─────────────────────
  it("5a. manager(branch=A) + 리드(branch=A) → 허용", () => {
    const result = canAccessLead({
      actorRole: "manager",
      actorOpenId: "user-mgr",
      actorBranchId: "branch-A",
      leadBranchId: "branch-A",
      leadAssigneeId: "other-agent",  // 배정 상관없이 허용
    });
    expect(result.allowed).toBe(true);
  });

  it("5b. branch_manager도 같은 지점 전건 허용", () => {
    const result = canAccessLead({
      actorRole: "branch_manager",
      actorOpenId: "user-bmgr",
      actorBranchId: "branch-A",
      leadBranchId: "branch-A",
      leadAssigneeId: null,
    });
    expect(result.allowed).toBe(true);
  });

  // ── 6. agent → 본인 배정 또는 미배정 허용, 타인 배정 거부 ───────────────────
  it("6a. 상담원(branch=A) + 리드(branch=A, assignee=본인) → 허용", () => {
    const result = canAccessLead({
      actorRole: "agent", actorOpenId: "user-agent",
      actorBranchId: "branch-A", leadBranchId: "branch-A", leadAssigneeId: "user-agent",
    });
    expect(result.allowed).toBe(true);
  });

  it("6b. 상담원(branch=A) + 리드(branch=A, assignee=다른사람) → 거부", () => {
    const result = canAccessLead({
      actorRole: "agent", actorOpenId: "user-agent",
      actorBranchId: "branch-A", leadBranchId: "branch-A", leadAssigneeId: "other-agent",
    });
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("다른 상담원에게 배정된 상담입니다.");
  });

  it("6c. 상담원(branch=A) + 리드(branch=A, assignee=null) → 허용", () => {
    const result = canAccessLead({
      actorRole: "agent", actorOpenId: "user-agent",
      actorBranchId: "branch-A", leadBranchId: "branch-A", leadAssigneeId: null,
    });
    expect(result.allowed).toBe(true);
    expect(result.reason).toContain("같은 지점의 미배정 상담입니다.");
  });

  it("agent+same branch+unassigned -> allowed", () => {
    for (const unassignedId of [null, undefined, ""]) {
      const res = canAccessLead({
        actorRole: "agent", actorOpenId: "user-agent",
        actorBranchId: "branch-A", leadBranchId: "branch-A", leadAssigneeId: unassignedId,
      });
      expect(res.allowed).toBe(true);
      expect(res.reason).toBe("같은 지점의 미배정 상담입니다.");
    }
  });

  it("agent+same branch+assigned to someone else -> denied", () => {
    const result = canAccessLead({
      actorRole: "agent", actorOpenId: "user-agent",
      actorBranchId: "branch-A", leadBranchId: "branch-A", leadAssigneeId: "other-agent",
    });
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe("다른 상담원에게 배정된 상담입니다.");
  });

  it("agent+same branch+assigned to self -> allowed", () => {
    const result = canAccessLead({
      actorRole: "agent", actorOpenId: "user-agent",
      actorBranchId: "branch-A", leadBranchId: "branch-A", leadAssigneeId: "user-agent",
    });
    expect(result.allowed).toBe(true);
    expect(result.reason).toBe("본인에게 배정된 상담입니다.");
  });

  // ── 경계 케이스: "unassigned" 리드 ────────────────────────────────────────
  it('경계: unassigned 리드는 대표에게만 허용된다', () => {
    const presidentResult = canAccessLead({
      actorRole: "president",
      actorOpenId: "user-president",
      actorBranchId: null,
      leadBranchId: "unassigned",
    });
    expect(presidentResult.allowed).toBe(true);

    const agentResult = canAccessLead({
      actorRole: "agent",
      actorOpenId: "user-agent",
      actorBranchId: "branch-A",
      leadBranchId: "unassigned",
    });
    expect(agentResult.allowed).toBe(false);
    expect(agentResult.reason).toContain("다른 지점");
  });
});
