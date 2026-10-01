type StaffDocLike = { id: string; data: () => Record<string, unknown> | undefined };

const HQ_ROLES = new Set(["president", "super_admin"]);

const isTestAccountEmail = (email: unknown): boolean =>
  typeof email === "string" && /@[^@\s]+\.local$/i.test(email.trim());

// 자동 배정 후보 id 를 고른다(정렬된 id 배열). 리드에 지점이 없으면 지금처럼 전체 후보다.
// 지점이 있으면: 같은 지점 담당자 → (없으면) 본사 계정(president·super_admin) → (없으면) 전체 후보.
// 타 지점 담당자에게 배정하면 지점 격리 때문에 그 담당자가 리드를 못 보므로 "전체 폴백"은 마지막 수단이다.
export function pickAssigneeIds(docs: StaffDocLike[], branchId?: string | null): string[] {
  const mapped = docs.map((d) => {
    const data = d.data() ?? {};
    return {
      id: d.id,
      role: typeof data.role === "string" ? data.role : "",
      branchId: typeof data.branchId === "string" && data.branchId ? data.branchId : null,
      email: data.email,
    };
  });
  const staff = mapped.filter((s) => !isTestAccountEmail(s.email));
  if (staff.length === 0) return [];

  let pool = staff;
  if (branchId) {
    const same = staff.filter((s) => s.branchId === branchId);
    const hq = staff.filter((s) => HQ_ROLES.has(s.role));
    pool = same.length > 0 ? same : hq.length > 0 ? hq : staff;
  }
  return pool.map((s) => s.id).sort();
}

