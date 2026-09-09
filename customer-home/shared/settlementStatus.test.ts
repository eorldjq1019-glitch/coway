import { describe, expect, it } from "vitest";
import {
  currentYearMonthKst,
  settlementStatusLabel,
  canConfirmAll,
  canMarkPaid,
  type SettlementStatus,
} from "./settlementStatus.js";

describe("CL-N3 settlementStatus pure module tests", () => {
  it("KST 년월 계산 - UTC 자정 직후 / 월말 경계 검증 (2026-09-30 15:30 UTC -> 2026-10 KST)", () => {
    // 2026-09-30 15:30:00 UTC = 2026-10-01 00:30:00 KST
    const date = new Date("2026-09-30T15:30:00Z");
    expect(currentYearMonthKst(date)).toBe("2026-10");
  });

  it("KST 년월 계산 - UTC 자정 직후 (2026-09-01 00:00:00 UTC -> 2026-09-01 09:00:00 KST)", () => {
    const date = new Date("2026-09-01T00:00:00Z");
    expect(currentYearMonthKst(date)).toBe("2026-09");
  });

  it("KST 년월 계산 - 한국 시각 오전 9시 이전 (2026-08-31 16:00:00 UTC -> 2026-09-01 01:00:00 KST)", () => {
    // toISOString()을 쓰면 '2026-08'이 나오지만 KST는 '2026-09'여야 함
    const date = new Date("2026-08-31T16:00:00Z");
    expect(currentYearMonthKst(date)).toBe("2026-09");
  });

  it("상태별 한글 라벨 검증", () => {
    expect(settlementStatusLabel("open")).toBe("작성중");
    expect(settlementStatusLabel("closed")).toBe("마감");
    expect(settlementStatusLabel("confirmed")).toBe("확정");
    expect(settlementStatusLabel("paid")).toBe("지급완료");
  });

  it("canConfirmAll: closed 상태에서만 true", () => {
    expect(canConfirmAll("closed")).toBe(true);
    expect(canConfirmAll("open")).toBe(false);
    expect(canConfirmAll("confirmed")).toBe(false);
    expect(canConfirmAll("paid")).toBe(false);
  });

  it("canMarkPaid: confirmed 상태에서만 true", () => {
    expect(canMarkPaid("confirmed")).toBe(true);
    expect(canMarkPaid("open")).toBe(false);
    expect(canMarkPaid("closed")).toBe(false);
    expect(canMarkPaid("paid")).toBe(false);
  });
});

import { resolveBranchScope } from "./branchScope.js";

describe("CL-N3 branch isolation and scope tests", () => {
  const mockBranches = [
    { id: "hq", parentId: null },
    { id: "branch-seoul", parentId: "hq" },
    { id: "sub-gangnam", parentId: "branch-seoul" },
    { id: "branch-busan", parentId: "hq" },
  ];

  it("agent / manager는 본인 소속 지점만 스코프에 포함 (타 지점 격리)", () => {
    const scope = resolveBranchScope({ role: "agent", branchId: "branch-seoul" }, mockBranches);
    expect(scope).toEqual({ kind: "only", ids: ["branch-seoul"] });
    expect(scope.kind === "only" && scope.ids.includes("branch-busan")).toBe(false);
  });

  it("지점 미배정 사용자는 빈 스코프 반환 (데이터 접근 원천 차단)", () => {
    const scopeNoBranch = resolveBranchScope({ role: "agent", branchId: null }, mockBranches);
    expect(scopeNoBranch).toEqual({ kind: "only", ids: [] });

    const scopeEmptyUser = resolveBranchScope(null, mockBranches);
    expect(scopeEmptyUser).toEqual({ kind: "only", ids: [] });
  });

  it("super_admin / president는 전 지점 접근 허용 { kind: 'all' }", () => {
    expect(resolveBranchScope({ role: "president" }, mockBranches)).toEqual({ kind: "all" });
    expect(resolveBranchScope({ role: "super_admin" }, mockBranches)).toEqual({ kind: "all" });
  });

  it("타 지점 리드/추천인 접근 시 권한 검증 차단 로직 검증", () => {
    const agentScope = resolveBranchScope({ role: "agent", branchId: "branch-seoul" }, mockBranches);
    const busanLead = { id: "lead-99", branchId: "branch-busan" };
    const seoulLead = { id: "lead-100", branchId: "branch-seoul" };

    const checkAccess = (scope: typeof agentScope, lead: { branchId?: string | null }) => {
      if (scope.kind === "all") return true;
      return Boolean(lead.branchId && scope.ids.includes(lead.branchId));
    };

    expect(checkAccess(agentScope, busanLead)).toBe(false); // 타 지점 차단
    expect(checkAccess(agentScope, seoulLead)).toBe(true);  // 본인 지점 허용

    const unassignedScope = resolveBranchScope({ role: "agent", branchId: "" }, mockBranches);
    expect(checkAccess(unassignedScope, seoulLead)).toBe(false); // 미배정 시 차단
  });
});

