export interface BackfillLeadInput {
  id: string;
  assignedToUserId: unknown;
}

export interface BackfillUserInput {
  id: string;
  openId: unknown;
}

export type BackfillActionReason =
  | "unassigned"
  | "already_openid"
  | "ambiguous"
  | "no_openid"
  | "unknown_user";

export type BackfillPlanResult =
  | { leadId: string; action: "convert"; to: string; reason?: string }
  | { leadId: string; action: "skip"; reason: BackfillActionReason; to?: undefined };

/**
 * 리드의 assignedToUserId를 openId로 통일하기 위한 순수 백필 계획 함수.
 */
export function planAssigneeBackfill(
  leads: BackfillLeadInput[],
  users: BackfillUserInput[]
): BackfillPlanResult[] {
  return leads.map((lead): BackfillPlanResult => {
    const rawVal = lead.assignedToUserId;
    if (typeof rawVal !== "string" || rawVal.trim().length === 0) {
      return { leadId: lead.id, action: "skip", reason: "unassigned" };
    }

    const assignedId = rawVal.trim();

    // 1. 매칭되는 사용자 검색
    const matchedByOpenId = users.filter((u) => typeof u.openId === "string" && u.openId === assignedId);
    const matchedById = users.filter((u) => u.id === assignedId);

    // 2. 문서 id 매칭이 다수이거나, 서로 다른 두 사용자 간에 문서 id와 openId가 충돌하는 경우
    if (matchedById.length > 1) {
      return { leadId: lead.id, action: "skip", reason: "ambiguous" };
    }

    if (matchedById.length > 0 && matchedByOpenId.length > 0) {
      const byIdUser = matchedById[0];
      const hasConflict = matchedByOpenId.some((u) => u.id !== byIdUser.id) || matchedByOpenId.length > 1;
      if (hasConflict) {
        return { leadId: lead.id, action: "skip", reason: "ambiguous" };
      }
      // 동일 사용자의 id와 openId가 모두 일치하는 경우 (user.id === user.openId === assignedId)
      return { leadId: lead.id, action: "skip", reason: "already_openid" };
    }

    // 3. openId로만 매칭된 경우
    if (matchedByOpenId.length > 0) {
      return { leadId: lead.id, action: "skip", reason: "already_openid" };
    }

    // 4. 문서 id로만 정확히 한 명 매칭된 경우
    if (matchedById.length === 1) {
      const user = matchedById[0];
      const openId = typeof user.openId === "string" ? user.openId.trim() : "";
      if (!openId) {
        return { leadId: lead.id, action: "skip", reason: "no_openid" };
      }
      if (openId === user.id) {
        return { leadId: lead.id, action: "skip", reason: "already_openid" };
      }
      return { leadId: lead.id, action: "convert", to: openId };
    }

    // 5. 어느 사용자에도 해당하지 않는 경우
    return { leadId: lead.id, action: "skip", reason: "unknown_user" };
  });
}
