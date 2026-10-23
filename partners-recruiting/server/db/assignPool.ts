// 출처: customer-home/server/db/assignCandidates.ts
import { isOnLeave } from "./leavePeriod.js";

type StaffDocLike = { id: string; data: () => Record<string, unknown> | undefined };

const HQ_ROLES = new Set(["president", "super_admin"]);

const isTestAccountEmail = (email: unknown): boolean =>
  typeof email === "string" && /@[^@\s]+\.local$/i.test(email.trim());

export function getYmdKst(input: Date | string | number = new Date()): string {
  const d = typeof input === "string" || typeof input === "number" ? new Date(input) : input;
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(d);
}

export interface PickAssigneeOptions {
  onDutyIds?: string[] | Set<string> | null;
  todayKst?: string;
}

// 반환 id 는 users 문서의 openId(로그인 id)다 — customer-home 의 접근 판정·내 리드 목록이 openId 로 비교한다. openId 가 없는 옛 문서는 문서 id.
// 자동 배정 후보 id 를 고른다(정렬된 id 배열). 리드에 지점이 없으면 지금처럼 전체 후보다.
// 지점이 있으면: 같은 지점 담당자 → (없으면) 본사 계정(president·super_admin) → (없으면) 전체 후보.
// 타 지점 담당자에게 배정하면 지점 격리 때문에 그 담당자가 리드를 못 보므로 "전체 폴백"은 마지막 수단이다.
export function pickAssigneeIds(
  docs: StaffDocLike[],
  branchId?: string | null,
  optionsOrOnDuty?: PickAssigneeOptions | string[] | Set<string> | null,
  paramTodayKst?: string
): string[] {
  let onDutyIds: string[] | Set<string> | null = null;
  let todayKst: string | undefined = undefined;

  if (Array.isArray(optionsOrOnDuty) || optionsOrOnDuty instanceof Set) {
    onDutyIds = optionsOrOnDuty;
    todayKst = paramTodayKst;
  } else if (optionsOrOnDuty && typeof optionsOrOnDuty === "object") {
    onDutyIds = optionsOrOnDuty.onDutyIds ?? null;
    todayKst = optionsOrOnDuty.todayKst;
  }

  const effectiveTodayKst = todayKst || getYmdKst();

  const mapped = docs.map((d) => {
    const data = d.data() ?? {};
    return {
      id: typeof data.openId === "string" && data.openId ? data.openId : d.id,
      role: typeof data.role === "string" ? data.role : "",
      status: typeof data.status === "string" ? data.status : "active",
      branchId: typeof data.branchId === "string" && data.branchId ? data.branchId : null,
      email: data.email,
      systemAccount: data.systemAccount === true,
      assignPauseFrom: typeof data.assignPauseFrom === "string" ? data.assignPauseFrom.trim() : null,
      assignPausedUntil: typeof data.assignPausedUntil === "string" ? data.assignPausedUntil.trim() : null,
    };
  });

  const staff = mapped.filter((s) => {
    if (s.systemAccount) return false;
    if (isTestAccountEmail(s.email)) return false;
    if (s.status !== "active") return false;
    if (isOnLeave(s.assignPauseFrom, s.assignPausedUntil, effectiveTodayKst)) return false;
    return true;
  });

  if (staff.length === 0) return [];

  let pool = staff;
  if (branchId) {
    const same = staff.filter((s) => s.branchId === branchId);
    const hq = staff.filter((s) => HQ_ROLES.has(s.role));
    pool = same.length > 0 ? same : hq.length > 0 ? hq : staff;
  }

  if (onDutyIds) {
    const onDutySet = onDutyIds instanceof Set ? onDutyIds : new Set(onDutyIds);
    const onDutyPool = pool.filter((s) => onDutySet.has(s.id));
    if (onDutyPool.length > 0) {
      pool = onDutyPool;
    }
  }

  return pool.map((s) => s.id).sort();
}
