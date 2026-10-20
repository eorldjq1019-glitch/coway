import { hourKst } from "./kst.js";

export const UNMASK_THRESHOLD_24H = 30;
export const SENSITIVE_ACTIONS = [
  "consultation.unmask_phone",
  "partner.reveal_bank_account",
] as const;

export type SensitiveAction = (typeof SENSITIVE_ACTIONS)[number];

export interface AuditLogItem {
  actorId: string;
  actorEmail?: string | null;
  action: string;
  createdAt: Date;
}

export interface SecuritySummary {
  unmaskTop: Array<{
    actorId: string;
    who: string;
    count: number;
    over: boolean;
    actorName?: string | null;
    actorRoleLabel?: string | null;
  }>;
  lateNight: Array<{
    actorId: string;
    who: string;
    count: number;
    actorName?: string | null;
    actorRoleLabel?: string | null;
  }>;
  truncated: boolean;
}

export function maskEmail(e: string | null): string {
  if (!e) return "(알 수 없음)";
  const atIdx = e.indexOf("@");
  if (atIdx === -1) {
    return e.length <= 2 ? `${e}***` : `${e.slice(0, 2)}***`;
  }
  const local = e.slice(0, atIdx);
  const domain = e.slice(atIdx + 1);
  const prefix = local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

export function summarizeSecurity(logs: AuditLogItem[], limit: number): SecuritySummary {
  const unmaskMap = new Map<string, { actorId: string; email: string | null; count: number }>();
  const lateNightMap = new Map<string, { actorId: string; email: string | null; count: number }>();

  for (const log of logs) {
    if (log.action === "consultation.unmask_phone") {
      const existing = unmaskMap.get(log.actorId);
      if (existing) {
        existing.count += 1;
        if (!existing.email && log.actorEmail) existing.email = log.actorEmail;
      } else {
        unmaskMap.set(log.actorId, { actorId: log.actorId, email: log.actorEmail ?? null, count: 1 });
      }
    }

    if ((SENSITIVE_ACTIONS as readonly string[]).includes(log.action)) {
      const h = hourKst(log.createdAt);
      if (h >= 0 && h <= 5) {
        const existing = lateNightMap.get(log.actorId);
        if (existing) {
          existing.count += 1;
          if (!existing.email && log.actorEmail) existing.email = log.actorEmail;
        } else {
          lateNightMap.set(log.actorId, { actorId: log.actorId, email: log.actorEmail ?? null, count: 1 });
        }
      }
    }
  }

  const unmaskTop = Array.from(unmaskMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map((item) => ({
      actorId: item.actorId,
      who: maskEmail(item.email),
      count: item.count,
      over: item.count >= UNMASK_THRESHOLD_24H,
    }));

  const lateNight = Array.from(lateNightMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map((item) => ({
      actorId: item.actorId,
      who: maskEmail(item.email),
      count: item.count,
    }));

  // ponytail: 최근 limit 건만 본다 — 24시간 기록이 더 많으면 truncated
  const truncated = logs.length >= limit;

  return { unmaskTop, lateNight, truncated };
}
