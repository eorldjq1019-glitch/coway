import { maskName } from "../../shared/pii.js";

export const KST_OFFSET_MS = 9 * 3600_000;
export const DAY_MS = 86_400_000;

export function kstDayStart(ms: number): number {
  return Math.floor((ms + KST_OFFSET_MS) / DAY_MS) * DAY_MS - KST_OFFSET_MS;
}

export function kstWeekdayIndex(ms: number): number {
  return (new Date(ms + KST_OFFSET_MS).getUTCDay() + 6) % 7;
}

export function kstWeekStart(ms: number): number {
  return kstDayStart(ms) - kstWeekdayIndex(ms) * DAY_MS;
}

export function kstMonthStart(ms: number): number {
  const k = new Date(ms + KST_OFFSET_MS);
  return Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), 1) - KST_OFFSET_MS;
}

export function toMs(v: unknown): number | null {
  if (v !== null && typeof v === "object" && typeof (v as { toMillis?: unknown }).toMillis === "function") {
    const ms = (v as { toMillis: () => number }).toMillis();
    return Number.isFinite(ms) ? ms : null;
  }
  if (v instanceof Date) {
    const ms = v.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") {
    const ms = Date.parse(v);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

export function classifySource(utmSource: unknown, referralCode: unknown): string {
  const rawUtm = typeof utmSource === "string" ? utmSource.trim() : "";
  if (rawUtm) {
    const low = rawUtm.toLowerCase();
    if (low.includes("naver")) return "네이버";
    if (low.includes("kakao")) return "카카오";
    if (low.includes("instagram") || low === "ig" || low.startsWith("ig_")) return "인스타그램";
    if (low.includes("google")) return "구글";
    if (low.includes("youtube")) return "유튜브";
    return rawUtm;
  }
  const rawRef = typeof referralCode === "string" ? referralCode.trim() : "";
  if (rawRef) return "장팀장 소개 링크";
  return "직접·알 수 없음";
}

export type WaitingStep = "not_contacted" | "contacted" | "guiding" | "other";

export function waitingStep(d: {
  status?: unknown;
  firstContactAt?: unknown;
  lastContactedAt?: unknown;
}): WaitingStep {
  const hasContact = d.firstContactAt != null || d.lastContactedAt != null;
  if (d.status === "new") return hasContact ? "contacted" : "not_contacted";
  if (d.status === "contacted") return "contacted";
  if (d.status === "qualified") return "guiding";
  return "other";
}

export interface ApplicantRow {
  id: string;
  name?: unknown;
  status?: unknown;
  partnerApprovalStatus?: unknown;
  createdAtMs: number | null;
  firstContactAt?: unknown;
  lastContactedAt?: unknown;
  nextFollowUpAtMs?: number | null;
  utmSource?: unknown;
  referralCode?: unknown;
}

export interface WaitingApplicantItem {
  id: string;
  maskedName: string;
  step: WaitingStep;
  createdAt: string | null;
  nextFollowUpAt: string | null;
}

export interface SourceCountItem {
  label: string;
  count: number;
}

export function summarizeApplicants(rows: ApplicantRow[], nowMs: number) {
  const day0 = kstDayStart(nowMs);
  const week0 = kstWeekStart(nowMs);
  const lastWeek0 = week0 - 7 * DAY_MS;
  const monthAgo = nowMs - 30 * DAY_MS;

  let todayNew = 0;
  let weekNew = 0;
  let notContacted = 0;
  let oldestWaitingMs: number | null = null;
  let approvalPending = 0;
  let activeApplicants = 0;
  let approved30 = 0;
  let sourcesTotal = 0;

  const sourceMap = new Map<string, number>();
  const thisWeek = [0, 0, 0, 0, 0, 0, 0];
  const lastWeek = [0, 0, 0, 0, 0, 0, 0];
  const pendingRows: ApplicantRow[] = [];

  for (const r of rows) {
    const isPending = r.partnerApprovalStatus === "pending";
    const isApproved = r.partnerApprovalStatus === "approved";
    const hasContact = r.firstContactAt != null || r.lastContactedAt != null;

    if (isPending) {
      approvalPending += 1;
      pendingRows.push(r);
      if (r.status === "new" && !hasContact) {
        notContacted += 1;
        if (r.createdAtMs !== null && (oldestWaitingMs === null || r.createdAtMs < oldestWaitingMs)) {
          oldestWaitingMs = r.createdAtMs;
        }
      }
    }

    if (isApproved && r.status !== "archived") activeApplicants += 1;

    if (r.createdAtMs !== null) {
      if (r.createdAtMs >= day0) todayNew += 1;
      if (r.createdAtMs >= week0 && r.createdAtMs < week0 + 7 * DAY_MS) {
        weekNew += 1;
        thisWeek[kstWeekdayIndex(r.createdAtMs)] += 1;
      } else if (r.createdAtMs >= lastWeek0 && r.createdAtMs < week0) {
        lastWeek[kstWeekdayIndex(r.createdAtMs)] += 1;
      }
      if (isApproved && r.createdAtMs >= monthAgo) approved30 += 1;
      if (r.createdAtMs >= monthAgo) {
        sourcesTotal += 1;
        const label = classifySource(r.utmSource, r.referralCode);
        sourceMap.set(label, (sourceMap.get(label) ?? 0) + 1);
      }
    }
  }

  pendingRows.sort((a, b) => {
    if (a.createdAtMs === null && b.createdAtMs === null) return 0;
    if (a.createdAtMs === null) return 1;
    if (b.createdAtMs === null) return -1;
    return a.createdAtMs - b.createdAtMs;
  });

  const waiting: WaitingApplicantItem[] = pendingRows.slice(0, 5).map((r) => ({
    id: r.id,
    maskedName: maskName(typeof r.name === "string" ? r.name : null),
    step: waitingStep(r),
    createdAt: r.createdAtMs !== null ? new Date(r.createdAtMs).toISOString() : null,
    nextFollowUpAt: r.nextFollowUpAtMs != null ? new Date(r.nextFollowUpAtMs).toISOString() : null,
  }));

  const sortedSources = Array.from(sourceMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ko"));

  const sources30: SourceCountItem[] =
    sortedSources.length >= 6
      ? [
          ...sortedSources.slice(0, 5),
          { label: "기타", count: sortedSources.slice(5).reduce((acc, s) => acc + s.count, 0) },
        ]
      : sortedSources;

  return {
    todayNew,
    weekNew,
    notContacted,
    oldestWaitingAt: oldestWaitingMs !== null ? new Date(oldestWaitingMs).toISOString() : null,
    approvalPending,
    activeApplicants,
    waiting,
    approved30,
    sources30,
    sourcesTotal,
    weekday: { thisWeek, lastWeek },
  };
}
