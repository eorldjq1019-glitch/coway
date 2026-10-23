export type StaffLike = {
  id?: string;
  openId?: string;
  name?: string | null;
};

export type LeadAssigneeInput = {
  assigneeId?: string | null;
  assignedToUserId?: string | null;
  assigneeName?: string | null;
  [key: string]: unknown;
};

/**
 * 서버 leadAssigneeOf(leadAccessHelpers.ts:20)와 동일한 순서:
 * `assigneeId || assignedToUserId`, 빈 문자열은 null 취급.
 */
export function leadAssigneeOf(lead?: LeadAssigneeInput | null): string | null {
  if (!lead) return null;
  const aid = typeof lead.assigneeId === "string" && lead.assigneeId.trim() ? lead.assigneeId.trim() : null;
  const uid = typeof lead.assignedToUserId === "string" && lead.assignedToUserId.trim() ? lead.assignedToUserId.trim() : null;
  return aid || uid || null;
}

/**
 * 담당자 표시 이름 결정 순서:
 * 1) staff 목록(openId·문서 id 둘 다 매칭)
 * 2) lead.assigneeName
 * 3) "미배정"
 */
export function resolveAssigneeDisplayName(
  lead?: LeadAssigneeInput | null,
  staffList?: StaffLike[] | null,
  unassignedLabel = "미배정"
): string {
  if (!lead) return unassignedLabel;
  const uid = leadAssigneeOf(lead);
  if (!uid) {
    if (lead.assigneeName && lead.assigneeName.trim()) {
      return lead.assigneeName.trim();
    }
    return unassignedLabel;
  }

  if (Array.isArray(staffList) && staffList.length > 0) {
    const matched = staffList.find(
      (s) => (s.openId && s.openId === uid) || (s.id && s.id === uid)
    );
    if (matched?.name && matched.name.trim()) {
      return matched.name.trim();
    }
  }

  if (lead.assigneeName && lead.assigneeName.trim()) {
    return lead.assigneeName.trim();
  }

  return unassignedLabel;
}
