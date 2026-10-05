import { describe, it, expect } from "vitest";
import { assertMergeAllowed } from "./adminMergeGuard.js";
import type { User } from "../db.js";

describe("adminMergeGuard — assertMergeAllowed", () => {
  const presidentCallerA = { openId: "pA-1", role: "president", branchId: "branch_A" };
  const superAdminCaller = { openId: "sa-1", role: "super_admin", branchId: "branch_A" };

  const superAdminUser: User = {
    id: "u-sa", openId: "sa-1", role: "super_admin", branchId: "branch_A",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const presidentUserA: User = {
    id: "u-pA", openId: "pA-1", role: "president", branchId: "branch_A",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const presidentUserB: User = {
    id: "u-pB", openId: "pB-1", role: "president", branchId: "branch_A",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const agentUserA: User = {
    id: "u-aA", openId: "aA-1", role: "agent", branchId: "branch_A",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const agentUserB: User = {
    id: "u-aB", openId: "aB-1", role: "agent", branchId: "branch_B",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };

  it("1. keep 없음 -> NOT_FOUND '유지할 계정을 찾을 수 없습니다.'", () => {
    expect(() => assertMergeAllowed(presidentCallerA, undefined, agentUserA)).toThrowError(
      expect.objectContaining({ code: "NOT_FOUND", message: "유지할 계정을 찾을 수 없습니다." })
    );
  });

  it("2. keep super_admin (상위 등급) -> FORBIDDEN '상위 등급 계정으로는 병합할 수 없습니다.'", () => {
    expect(() => assertMergeAllowed(presidentCallerA, superAdminUser, agentUserA)).toThrowError(
      expect.objectContaining({ code: "FORBIDDEN", message: "상위 등급 계정으로는 병합할 수 없습니다." })
    );
  });

  it("3. keep B지점 agent (타 지점) -> FORBIDDEN '타 지점 계정으로는 병합할 수 없습니다.'", () => {
    expect(() => assertMergeAllowed(presidentCallerA, agentUserB, agentUserA)).toThrowError(
      expect.objectContaining({ code: "FORBIDDEN", message: "타 지점 계정으로는 병합할 수 없습니다." })
    );
  });

  it("4. drop 동급 president -> FORBIDDEN '자신과 동급이거나 상위 등급 사용자는 병합할 수 없습니다.'", () => {
    expect(() => assertMergeAllowed(presidentCallerA, agentUserA, presidentUserA)).toThrowError(
      expect.objectContaining({ code: "FORBIDDEN", message: "자신과 동급이거나 상위 등급 사용자는 병합할 수 없습니다." })
    );
  });

  it("5. keep 자기 자신(동급 president) / drop A지점 agent -> 통과", () => {
    expect(() => assertMergeAllowed(presidentCallerA, presidentUserA, agentUserA)).not.toThrow();
  });

  it("6. super_admin caller가 타 지점(B지점) 사용자 병합 -> 통과", () => {
    expect(() => assertMergeAllowed(superAdminCaller, agentUserB, agentUserB)).not.toThrow();
  });

  it("7. president A(pA-1) keep = 다른 president(pB-1, 같은 지점) -> FORBIDDEN '동급 타인 계정으로는 병합할 수 없습니다.'", () => {
    expect(() => assertMergeAllowed(presidentCallerA, presidentUserB, agentUserA)).toThrowError(
      expect.objectContaining({ code: "FORBIDDEN", message: "동급 타인 계정으로는 병합할 수 없습니다." })
    );
  });

  it("8. keep = 자기 자신 -> 통과", () => {
    expect(() => assertMergeAllowed({ openId: "pA-1", role: "president", branchId: "branch_A" }, presidentUserA, agentUserA)).not.toThrow();
  });

  it("9. branchId 없는 branch_manager -> FORBIDDEN '소속 지점이 없는 계정은 병합할 수 없습니다.'", () => {
    const noBranchCaller = { openId: "bmA-1", role: "branch_manager", branchId: null };
    expect(() => assertMergeAllowed(noBranchCaller, agentUserA, agentUserA)).toThrowError(
      expect.objectContaining({ code: "FORBIDDEN", message: "소속 지점이 없는 계정은 병합할 수 없습니다." })
    );
  });

  it("10. super_admin 은 branchId 없어도 통과", () => {
    const noBranchSuperAdmin = { openId: "sa-1", role: "super_admin", branchId: null };
    expect(() => assertMergeAllowed(noBranchSuperAdmin, agentUserA, agentUserB)).not.toThrow();
  });

  it("11. branchId 없는 president -> 통과", () => {
    const noBranchPresident = { openId: "pA-1", role: "president", branchId: null };
    expect(() => assertMergeAllowed(noBranchPresident, presidentUserA, agentUserA)).not.toThrow();
  });
});
