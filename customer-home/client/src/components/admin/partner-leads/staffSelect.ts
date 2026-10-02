/**
 * 상담원 배정 드롭다운 select의 현재 value를 결정하는 순수 헬퍼.
 * - assignedId가 null/undefined/빈 문자열이면 "" (미배정)
 * - 어떤 직원의 openId와 일치하면 그 openId 반환
 * - 어떤 직원의 id(문서 id)와 일치하면 그 직원의 openId ?? id 반환 (옛 데이터 호환)
 * - 직원 목록에 없으면 ""
 */
export function resolveStaffSelectValue(
  assignedId: string | null | undefined,
  staff: { id: string; openId?: string }[]
): string {
  if (!assignedId || assignedId.trim().length === 0) return "";
  const matchedByOpenId = staff.find((s) => s.openId === assignedId);
  if (matchedByOpenId) {
    return matchedByOpenId.openId ?? "";
  }
  const matchedById = staff.find((s) => s.id === assignedId);
  if (matchedById) {
    return matchedById.openId ?? matchedById.id;
  }
  return "";
}
