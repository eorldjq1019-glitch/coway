import { ymdKst } from "@shared/kst";

export type OpsRangePreset = "today" | "yesterday" | "thisWeek" | "thisMonth" | "last30";

export interface OpsDateRange {
  from: string;
  to: string;
}

export interface SanitizedOpsRange extends OpsDateRange {
  notice?: string;
}

function getKstDayOfWeek(d: Date): number {
  // Returns 0=Sun, 1=Mon, ..., 6=Sat in KST
  const ms = d.getTime() + 9 * 3600 * 1000;
  return (Math.floor(ms / 86400000) + 4) % 7;
}

export function getPresetRange(preset: OpsRangePreset, baseDate: Date = new Date()): OpsDateRange {
  const todayKst = ymdKst(baseDate);
  const noonToday = new Date(`${todayKst}T12:00:00+09:00`);

  switch (preset) {
    case "today":
      return { from: todayKst, to: todayKst };
    case "yesterday": {
      const yDate = new Date(noonToday.getTime() - 86400000);
      const yStr = ymdKst(yDate);
      return { from: yStr, to: yStr };
    }
    case "thisWeek": {
      const day = getKstDayOfWeek(noonToday);
      const daysFromMon = day === 0 ? 6 : day - 1;
      const monDate = new Date(noonToday.getTime() - daysFromMon * 86400000);
      return { from: ymdKst(monDate), to: todayKst };
    }
    case "thisMonth": {
      const firstDay = `${todayKst.slice(0, 7)}-01`;
      return { from: firstDay, to: todayKst };
    }
    case "last30": {
      const start = new Date(noonToday.getTime() - 29 * 86400000);
      return { from: ymdKst(start), to: todayKst };
    }
  }
}

export function sanitizeOpsRange(from: string, to: string, maxDays = 92): SanitizedOpsRange {
  let effectiveFrom = from;
  let effectiveTo = to;
  let notice: string | undefined;

  if (effectiveTo < effectiveFrom) {
    effectiveTo = effectiveFrom;
    notice = "종료일이 시작일보다 앞서 시작일과 같게 맞췄어요.";
  }

  const fromTime = Date.parse(`${effectiveFrom}T00:00:00Z`);
  const toTime = Date.parse(`${effectiveTo}T00:00:00Z`);
  if (!isNaN(fromTime) && !isNaN(toTime)) {
    const diffDays = Math.round((toTime - fromTime) / 86400000) + 1;
    if (diffDays > maxDays) {
      const clampedFromTime = toTime - (maxDays - 1) * 86400000;
      effectiveFrom = new Date(clampedFromTime).toISOString().slice(0, 10);
      notice = "조회 기간은 최대 92일까지 볼 수 있어 시작일을 조정했어요.";
    }
  }

  return { from: effectiveFrom, to: effectiveTo, notice };
}

export function parseOpsQueryParams(searchStr: string): { from?: string; to?: string; branchId?: string } {
  const params = new URLSearchParams(searchStr.startsWith("?") ? searchStr.slice(1) : searchStr);
  const from = params.get("from") || undefined;
  const to = params.get("to") || undefined;
  const branchId = params.get("branch") || params.get("branchId") || undefined;
  return { from, to, branchId };
}

export function buildOpsQueryString(params: { from?: string; to?: string; branchId?: string }): string {
  const q = new URLSearchParams();
  if (params.from) q.set("from", params.from);
  if (params.to) q.set("to", params.to);
  if (params.branchId) q.set("branch", params.branchId);
  const s = q.toString();
  return s ? `?${s}` : "";
}

export function syncOpsUrl(params: { from?: string; to?: string; branchId?: string }): void {
  if (typeof window === "undefined") return;
  const qs = buildOpsQueryString(params);
  const newUrl = `${window.location.pathname}${qs}`;
  window.history.replaceState(null, "", newUrl);
}
