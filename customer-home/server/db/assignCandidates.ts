import { isTestAccountEmail } from "../../shared/testAccount.js";
import { isOnLeave } from "../../shared/leavePeriod.js";

export interface CandidateUser {
  id?: string;
  openId: string;
  name?: string | null;
  email?: string | null;
  role?: string;
  status?: string;
  workStatus?: string | null;
  branchId?: string | null;
  systemAccount?: boolean;
  assignPauseFrom?: string | null;
  assignPausedUntil?: string | null;
  [key: string]: unknown;
}

export interface PickAssignCandidatesParams {
  users: CandidateUser[];
  onDutyIds?: string[] | Set<string> | null;
  branchId?: string | null;
  todayKst: string;
  preferOnDuty?: boolean;
}

export interface PickAssignCandidatesResult {
  candidates: CandidateUser[];
  basis: "on_duty" | "all_active";
}

/**
 * AS1: 상담 자동 배정 후보 선정 순수 함수
 * 1. 제외: role ≠ agent, status ≠ active, systemAccount === true, .local 이메일, 휴가(isOnLeave)
 * 2. 지점 일치: 같은 지점 상담원이 1명 이상 있으면 그들로 한정
 * 3. 출근자 우선: preferOnDuty=true 일 때 출근자가 1명 이상이면 그들만(on_duty), 0명이면 남은 전체(all_active)
 */
export function pickAssignCandidates({
  users,
  onDutyIds,
  branchId,
  todayKst,
  preferOnDuty = true,
}: PickAssignCandidatesParams): PickAssignCandidatesResult {
  const list = Array.isArray(users) ? users : [];

  let candidates = list.filter((u) => {
    if (u.role !== "agent") return false;
    const status = u.status ?? "active";
    if (status !== "active") return false;
    if (u.systemAccount === true) return false;
    if (isTestAccountEmail(u.email)) return false;
    if (isOnLeave(u.assignPauseFrom, u.assignPausedUntil, todayKst)) {
      return false;
    }
    return true;
  });

  if (branchId) {
    const branchMatched = candidates.filter((u) => u.branchId === branchId);
    if (branchMatched.length > 0) candidates = branchMatched;
  }

  if (preferOnDuty && onDutyIds) {
    const onDutySet = onDutyIds instanceof Set ? onDutyIds : new Set(onDutyIds);
    const onDutyCandidates = candidates.filter(
      (a) => onDutySet.has(a.openId) || (typeof a.id === "string" && onDutySet.has(a.id))
    );
    if (onDutyCandidates.length > 0) {
      return { candidates: onDutyCandidates, basis: "on_duty" };
    }
  }

  return { candidates, basis: "all_active" };
}

export interface DispatchCandidate {
  openId: string;
  name?: string | null;
  todayCallCount?: number;
  assignPauseFrom?: string | null;
  assignPausedUntil?: string | null;
  [key: string]: unknown;
}

/**
 * AS1 2차: crmDispatcher dispatchNextAvailableAgent 용 휴가자 제외 및 Least-Loaded 선택
 */
export function pickNextAvailableAgent<T extends DispatchCandidate>(
  agents: T[],
  todayKst: string
): T | null {
  const filtered = (Array.isArray(agents) ? agents : []).filter((a) => {
    if (isOnLeave(a.assignPauseFrom, a.assignPausedUntil, todayKst)) {
      return false;
    }
    return true;
  });
  if (filtered.length === 0) return null;
  return [...filtered].sort((a, b) => (a.todayCallCount ?? 0) - (b.todayCallCount ?? 0))[0];
}
