import type { ConsultationStatus, ConsultationLeadStage } from "../server/db/crmTypes.js";

export const ALLOWED_STATUS_TRANSITIONS: Record<ConsultationStatus, readonly ConsultationStatus[]> = {
  new: ["contacted", "scheduled", "cancelled", "submitted-to-hq", "contract-sent"],
  contacted: ["scheduled", "completed", "cancelled", "submitted-to-hq", "contract-sent"],
  scheduled: ["contacted", "completed", "cancelled", "submitted-to-hq", "contract-sent"],
  "submitted-to-hq": ["contract-sent", "completed", "cancelled"],
  "contract-sent": ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export const ALLOWED_STAGE_TRANSITIONS: Record<ConsultationLeadStage, readonly ConsultationLeadStage[]> = {
  new: ["qualified", "consulting", "lost", "on_hold"],
  qualified: ["consulting", "quote_sent", "lost", "on_hold"],
  consulting: ["quote_sent", "installation_review", "won", "lost", "on_hold", "submitted-to-hq"],
  quote_sent: ["consulting", "installation_review", "won", "lost", "on_hold", "contract-sent", "submitted-to-hq"],
  installation_review: ["consulting", "quote_sent", "won", "lost", "on_hold", "submitted-to-hq", "install-scheduled"],
  won: ["submitted-to-hq", "contract-sent", "on_hold"],
  lost: [],
  on_hold: ["new", "qualified", "consulting", "quote_sent", "installation_review", "lost"],
  "submitted-to-hq": ["hq-review", "contract-sent", "on_hold", "lost"],
  "hq-review": ["submitted-to-hq", "contract-sent", "install-scheduled", "on_hold", "lost"],
  "contract-sent": ["install-scheduled", "installed", "won", "on_hold", "lost"],
  "install-scheduled": ["installed", "on_hold", "lost"],
  installed: ["won"],
};

export function canStatusTransition(from: string, to: string): boolean {
  if (!from || !to) return false;
  if (from === to) return true;
  if (from === "completed" || from === "cancelled") return false;
  const allowed = ALLOWED_STATUS_TRANSITIONS[from as ConsultationStatus];
  return Boolean(allowed && allowed.includes(to as ConsultationStatus));
}

export function canLeadStageTransition(from: string, to: string): boolean {
  if (!from || !to) return false;
  if (from === to) return true;
  if (from === "lost") return false;
  if (from === "installed" && to !== "won") return false;
  const allowed = ALLOWED_STAGE_TRANSITIONS[from as ConsultationLeadStage];
  return Boolean(allowed && allowed.includes(to as ConsultationLeadStage));
}

export function canTransition(from: string, to: string): boolean {
  if (!from || !to) return false;
  if (from === to) return true;
  if (["completed", "installed", "won"].includes(from) && ["new", "qualified", "consulting", "scheduled", "contacted"].includes(to)) {
    return false;
  }
  if (["cancelled", "lost"].includes(from) && ["new", "scheduled", "contacted", "consulting", "qualified"].includes(to)) {
    return false;
  }
  return canStatusTransition(from, to) || canLeadStageTransition(from, to);
}
