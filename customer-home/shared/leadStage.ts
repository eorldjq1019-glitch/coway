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

export class InvalidStateTransitionError extends Error {
  constructor(public from: string, public to: string) {
    super(`[LeadStageGuard] 상태를 '${from}'에서 '${to}'(으)로 변경할 수 없습니다.`);
    this.name = "InvalidStateTransitionError";
  }
}

export const ALLOWED_TRANSITIONS: Record<LeadStage, readonly LeadStage[]> = {
  new: ["qualified", "consulting", "lost", "on_hold"],
  qualified: ["consulting", "quote_sent", "lost", "on_hold"],
  consulting: ["quote_sent", "installation_review", "won", "lost", "on_hold", "submitted-to-hq"],
  quote_sent: ["consulting", "installation_review", "won", "lost", "on_hold", "contract-sent", "submitted-to-hq"],
  installation_review: ["consulting", "quote_sent", "won", "lost", "on_hold", "submitted-to-hq", "install-scheduled"],
  won: ["submitted-to-hq", "contract-sent", "on_hold"],
  lost: ["new", "consulting"],
  on_hold: ["new", "qualified", "consulting", "quote_sent", "installation_review", "lost"],
  "submitted-to-hq": ["hq-review", "contract-sent", "on_hold", "lost"],
  "hq-review": ["submitted-to-hq", "contract-sent", "install-scheduled", "on_hold", "lost"],
  "contract-sent": ["install-scheduled", "installed", "won", "on_hold", "lost"],
  "install-scheduled": ["installed", "on_hold", "lost"],
  installed: ["won"],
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
