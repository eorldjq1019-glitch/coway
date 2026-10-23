import { describe, it, expect } from "vitest";
import { pickAssignCandidates, pickNextAvailableAgent, type CandidateUser } from "./assignCandidates.js";

describe("AS1: pickAssignCandidates 단위 테스트", () => {
  const today = "2026-10-21";
  const baseAgent1: CandidateUser = { id: "user-1", openId: "open-1", name: "상담원1", email: "agent1@coway.test", role: "agent", status: "active", branchId: "branch-A" };
  const baseAgent2: CandidateUser = { id: "user-2", openId: "open-2", name: "상담원2", email: "agent2@coway.test", role: "agent", status: "active", branchId: "branch-A" };

  it("1. 출근자 있음 → 출근자만 반환 (basis: on_duty)", () => {
    const res = pickAssignCandidates({ users: [baseAgent1, baseAgent2], onDutyIds: ["open-1"], branchId: "branch-A", todayKst: today });
    expect(res.basis).toBe("on_duty");
    expect(res.candidates.map((c) => c.openId)).toEqual(["open-1"]);
  });

  it("2. 출근자 0명 → 활성 상담원 전체 순번 (basis: all_active)", () => {
    const res = pickAssignCandidates({ users: [baseAgent1, baseAgent2], onDutyIds: [], branchId: "branch-A", todayKst: today });
    expect(res.basis).toBe("all_active");
    expect(res.candidates.map((c) => c.openId)).toEqual(["open-1", "open-2"]);
  });

  it("3. 휴가(오늘까지) → 제외, 휴가(어제까지) → 포함 (자동 복귀)", () => {
    const agentVacationToday: CandidateUser = { ...baseAgent1, openId: "open-vac-today", assignPausedUntil: "2026-10-21" };
    const agentVacationYesterday: CandidateUser = { ...baseAgent2, openId: "open-vac-yesterday", assignPausedUntil: "2026-10-20" };
    const agentFutureLeave: CandidateUser = { ...baseAgent1, openId: "open-vac-future", assignPausedUntil: "2026-10-25" };

    const res = pickAssignCandidates({ users: [agentVacationToday, agentVacationYesterday, agentFutureLeave], onDutyIds: [], branchId: "branch-A", todayKst: today });
    expect(res.basis).toBe("all_active");
    expect(res.candidates.map((c) => c.openId)).toEqual(["open-vac-yesterday"]);
  });

  it("4. systemAccount === true 및 .local 이메일 계정 제외", () => {
    const sysAgent: CandidateUser = { ...baseAgent1, openId: "open-sys", systemAccount: true };
    const localAgent: CandidateUser = { ...baseAgent2, openId: "open-local", email: "qa-agent@coway.local" };
    const normalAgent: CandidateUser = { ...baseAgent1, openId: "open-normal" };
    const res = pickAssignCandidates({ users: [sysAgent, localAgent, normalAgent], onDutyIds: [], branchId: "branch-A", todayKst: today });
    expect(res.candidates.map((c) => c.openId)).toEqual(["open-normal"]);
  });

  it("5. 지점 일치 상담원 우선", () => {
    const branchBAgent: CandidateUser = { ...baseAgent2, openId: "open-branch-b", branchId: "branch-B" };
    const res = pickAssignCandidates({ users: [baseAgent1, branchBAgent], onDutyIds: [], branchId: "branch-A", todayKst: today });
    expect(res.candidates.map((c) => c.openId)).toEqual(["open-1"]);
  });

  it("6. 전원 제외 시 빈 배열 반환 (basis: all_active)", () => {
    const sysAgent: CandidateUser = { ...baseAgent1, systemAccount: true };
    const res = pickAssignCandidates({ users: [sysAgent], onDutyIds: [], branchId: "branch-A", todayKst: today });
    expect(res.candidates).toEqual([]);
    expect(res.basis).toBe("all_active");
  });

  it("7. preferOnDuty = false 설정 시 출근 여부 무시하고 전체 활성 상담원 반환 (basis: all_active)", () => {
    const res = pickAssignCandidates({ users: [baseAgent1, baseAgent2], onDutyIds: ["open-1"], branchId: "branch-A", todayKst: today, preferOnDuty: false });
    expect(res.basis).toBe("all_active");
    expect(res.candidates.map((c) => c.openId)).toEqual(["open-1", "open-2"]);
  });

  it("8. 미래 휴가(from 내일) 직원은 오늘 배정됨 / 기간 중이면 제외 / 기존 데이터(from 없음, until 오늘) 제외", () => {
    const agentFutureLeave: CandidateUser = { ...baseAgent1, openId: "open-future", assignPauseFrom: "2026-10-22", assignPausedUntil: "2026-10-28" };
    const agentDuringLeave: CandidateUser = { ...baseAgent1, openId: "open-during", assignPauseFrom: "2026-10-20", assignPausedUntil: "2026-10-25" };
    const agentLegacyToday: CandidateUser = { ...baseAgent2, openId: "open-legacy-today", assignPausedUntil: "2026-10-21" };
    const res = pickAssignCandidates({ users: [agentFutureLeave, agentDuringLeave, agentLegacyToday], onDutyIds: [], branchId: "branch-A", todayKst: today });
    expect(res.candidates.map((c) => c.openId)).toEqual(["open-future"]);
  });
});

describe("AS1 2차: pickNextAvailableAgent 단위 테스트", () => {
  const today = "2026-10-21";

  it("통화 수가 가장 적은 상담원을 Least-Loaded로 선택한다", () => {
    const agents = [
      { openId: "agent-busy", todayCallCount: 10 },
      { openId: "agent-free", todayCallCount: 1 },
      { openId: "agent-mid", todayCallCount: 5 },
    ];
    const chosen = pickNextAvailableAgent(agents, today);
    expect(chosen?.openId).toBe("agent-free");
  });

  it("휴가자(assignPausedUntil >= today)는 제외하고 선택한다", () => {
    const agents = [
      { openId: "agent-vacation", todayCallCount: 0, assignPausedUntil: "2026-10-21" },
      { openId: "agent-active", todayCallCount: 3, assignPausedUntil: "2026-10-20" },
    ];
    const chosen = pickNextAvailableAgent(agents, today);
    expect(chosen?.openId).toBe("agent-active");
  });

  it("전원 휴가이거나 목록이 비어있으면 null을 반환한다", () => {
    expect(pickNextAvailableAgent([], today)).toBeNull();
    const agents = [
      { openId: "agent-vacation-1", assignPausedUntil: "2026-10-25" },
      { openId: "agent-vacation-2", assignPausedUntil: "2026-10-21" },
    ];
    expect(pickNextAvailableAgent(agents, today)).toBeNull();
  });

  it("미래 휴가(from 내일) 직원은 오늘 배정됨 / 기간 중이면 제외 / 기존 데이터(from 없음, until 오늘) 제외", () => {
    const agents = [
      { openId: "agent-future", todayCallCount: 5, assignPauseFrom: "2026-10-22", assignPausedUntil: "2026-10-28" },
      { openId: "agent-during", todayCallCount: 1, assignPauseFrom: "2026-10-20", assignPausedUntil: "2026-10-25" },
      { openId: "agent-legacy", todayCallCount: 2, assignPausedUntil: "2026-10-21" },
    ];
    const chosen = pickNextAvailableAgent(agents, today);
    expect(chosen?.openId).toBe("agent-future");
  });
});
