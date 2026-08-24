export type LeadStatus = "new" | "assigned" | "contacting" | "quoted" | "closed" | "canceled";

export type PartnerLeadStatus = "new" | "reviewing" | "interview_scheduled" | "accepted" | "rejected";

export class InvalidStateTransitionError extends Error {
  constructor(public domain: string, public from: string, public to: string) {
    super(`[StateGuard] ${domain}의 상태를 '${from}'에서 '${to}'(으)로 변경할 수 없습니다.`);
    this.name = "InvalidStateTransitionError";
  }
}

const CONSULTATION_TRANSITIONS: Record<LeadStatus, readonly LeadStatus[]> = {
  new: ["assigned", "contacting", "canceled"],
  assigned: ["contacting", "quoted", "canceled"],
  contacting: ["quoted", "closed", "canceled", "assigned"],
  quoted: ["closed", "canceled", "contacting"],
  closed: [], // 종료 상태
  canceled: ["new", "assigned"], // 재오픈 허용
};

const PARTNER_TRANSITIONS: Record<PartnerLeadStatus, readonly PartnerLeadStatus[]> = {
  new: ["reviewing", "rejected"],
  reviewing: ["interview_scheduled", "accepted", "rejected"],
  interview_scheduled: ["accepted", "rejected", "reviewing"],
  accepted: ["rejected"],
  rejected: ["reviewing"], // 재검토 허용
};

/**
 * 고객 상담 리드 상태 전이 검증기
 */
export function assertConsultationTransition(from: LeadStatus, to: LeadStatus): void {
  if (from === to) return;
  const allowed = CONSULTATION_TRANSITIONS[from];
  if (!allowed || !allowed.includes(to)) {
    throw new InvalidStateTransitionError("고객상담(Consultation)", from, to);
  }
}

/**
 * 파트너스 리크루팅 리드 상태 전이 검증기
 */
export function assertPartnerTransition(from: PartnerLeadStatus, to: PartnerLeadStatus): void {
  if (from === to) return;
  const allowed = PARTNER_TRANSITIONS[from];
  if (!allowed || !allowed.includes(to)) {
    throw new InvalidStateTransitionError("파트너스(PartnerLead)", from, to);
  }
}

export function canTransition(from: LeadStatus, to: LeadStatus): boolean {
  if (from === to) return true;
  const allowed = CONSULTATION_TRANSITIONS[from];
  return Boolean(allowed?.includes(to));
}
