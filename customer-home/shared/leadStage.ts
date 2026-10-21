/**
 * Canonical 13-stage Lead Lifecycle State Machine (M47 / M36)
 */
export type LeadStage =
  | "new"
  | "qualified"
  | "consulting"
  | "quote_sent"
  | "installation_review"
  | "won"
  | "lost"
  | "on_hold"
  | "submitted-to-hq"
  | "hq-review"
  | "contract-sent"
  | "install-scheduled"
  | "installed";

export const LEAD_STAGES: readonly LeadStage[] = [
  "new",
  "qualified",
  "consulting",
  "quote_sent",
  "installation_review",
  "won",
  "lost",
  "on_hold",
  "submitted-to-hq",
  "hq-review",
  "contract-sent",
  "install-scheduled",
  "installed",
] as const;

export const LEAD_STAGE_LABELS: Record<LeadStage, string> = {
  new: "신규 접수",
  qualified: "적격 확인",
  consulting: "상담 진행",
  quote_sent: "견적 발송",
  installation_review: "설치 사전진단",
  won: "계약 완료",
  lost: "실패",
  on_hold: "보류/재연락",
  "submitted-to-hq": "본사 접수",
  "hq-review": "본사 검토중",
  "contract-sent": "계약서 발송",
  "install-scheduled": "설치 예약됨",
  installed: "설치 완료",
};

export class InvalidStateTransitionError extends Error {
  constructor(public from: string, public to: string) {
    const fromLabel = (LEAD_STAGE_LABELS as Record<string, string>)[from] || from;
    const toLabel = (LEAD_STAGE_LABELS as Record<string, string>)[to] || to;
    const isTerminal = from === "won" || from === "lost";
    const tail = isTerminal
      ? "계약 완료·종료된 상담은 되돌릴 수 없어요 — 정정이 필요하면 팀장에게 요청해 주세요."
      : "지금 단계에서 바로 갈 수 없는 상태예요. 다음 단계를 먼저 진행해 주세요.";
    super(`상담 상태를 '${fromLabel}'에서 '${toLabel}'(으)로 바꿀 수 없습니다. ${tail}`);
    this.name = "InvalidStateTransitionError";
  }
}

export const ALLOWED_TRANSITIONS: Record<LeadStage, readonly LeadStage[]> = {
  new: ["qualified", "consulting", "lost", "on_hold"],
  qualified: ["consulting", "quote_sent", "lost", "on_hold"],
  consulting: ["quote_sent", "installation_review", "won", "lost", "on_hold", "submitted-to-hq"],
  quote_sent: ["consulting", "installation_review", "won", "lost", "on_hold", "contract-sent", "submitted-to-hq"],
  installation_review: ["consulting", "quote_sent", "won", "lost", "on_hold", "submitted-to-hq", "install-scheduled"],
  won: ["submitted-to-hq", "contract-sent", "on_hold", "lost"],
  lost: ["new", "consulting"],
  on_hold: ["new", "qualified", "consulting", "quote_sent", "installation_review", "lost"],
  "submitted-to-hq": ["hq-review", "contract-sent", "on_hold", "lost"],
  "hq-review": ["submitted-to-hq", "contract-sent", "install-scheduled", "on_hold", "lost"],
  "contract-sent": ["install-scheduled", "installed", "won", "on_hold", "lost"],
  "install-scheduled": ["installed", "on_hold", "lost"],
  installed: ["won", "lost"],
};

export function canTransition(from: string, to: string): boolean {
  if (from === to) return true;
  if (!from || !LEAD_STAGES.includes(from as LeadStage)) return true;
  if (!LEAD_STAGES.includes(to as LeadStage)) return false;
  const allowed = ALLOWED_TRANSITIONS[from as LeadStage];
  return Boolean(allowed?.includes(to as LeadStage));
}

export function assertTransition(from: string, to: string): void {
  if (from === to) return;
  if (!from || !LEAD_STAGES.includes(from as LeadStage)) return;
  if (!LEAD_STAGES.includes(to as LeadStage)) {
    throw new InvalidStateTransitionError(from, to);
  }
  const allowed = ALLOWED_TRANSITIONS[from as LeadStage];
  if (!allowed || !allowed.includes(to as LeadStage)) {
    throw new InvalidStateTransitionError(from, to);
  }
}
