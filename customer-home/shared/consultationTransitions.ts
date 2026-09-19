import type { ConsultationStatus, ConsultationLeadStage } from "../server/db/crmTypes.js";
import { ALLOWED_TRANSITIONS } from "./leadStage.js";

export const ALLOWED_STATUS_TRANSITIONS: Record<ConsultationStatus, readonly ConsultationStatus[]> = {
  new: ["contacted", "scheduled", "cancelled", "submitted-to-hq", "contract-sent"],
  contacted: ["scheduled", "completed", "cancelled", "submitted-to-hq", "contract-sent"],
  scheduled: ["contacted", "completed", "cancelled", "submitted-to-hq", "contract-sent"],
  "submitted-to-hq": ["contract-sent", "completed", "cancelled"],
  "contract-sent": ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  agent_pending_confirmation: ["confirmed", "expired"],
  "remote-request": ["new"],
  confirmed: ["new"],
  expired: [],
  deleted: [],
};

export const ALLOWED_STAGE_TRANSITIONS: Record<ConsultationLeadStage, readonly ConsultationLeadStage[]> = {
  ...ALLOWED_TRANSITIONS,
  confirmed: ["new"],
  expired: [],
};

export function canStatusTransition(from: string, to: string): boolean {
  if (!from || !to) return false;
  if (from === to) return true;
  if (from === "completed" || from === "cancelled" || from === "expired" || from === "deleted") return false;
  const allowed = ALLOWED_STATUS_TRANSITIONS[from as ConsultationStatus];
  return Boolean(allowed && allowed.includes(to as ConsultationStatus));
}

export function canLeadStageTransition(from: string, to: string): boolean {
  if (!from || !to) return false;
  if (from === to) return true;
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
  if (["cancelled"].includes(from) && ["new", "scheduled", "contacted", "consulting", "qualified"].includes(to)) {
    return false;
  }
  return canStatusTransition(from, to) || canLeadStageTransition(from, to);
}
