import type { CapacityMetric } from "../../../server/capacity/capacityMetrics";

export function fmtKst(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value])
  );
  return `${p.year}.${p.month}.${p.day} ${p.hour}:${p.minute}`;
}

export function maskPhone(p?: string | null): string {
  const c = (p ?? "").replace(/-/g, "");
  return c.length >= 10 ? `${c.slice(0, 3)}-****-${c.slice(-4)}` : c;
}

export const METRIC_NAMES: Record<string, string> = {
  vercel_spend: "Vercel 이번 달 지출",
  supabase_db_size: "DB 용량",
  supabase_connections: "DB 동시 접속",
  monthly_visitors: "이번 달 방문자",
};

export function formatUsage(m: CapacityMetric): string {
  if (m.unit === "USD") return `$${m.used.toFixed(2)} / $${m.limit.toFixed(2)}`;
  if (m.unit === "bytes") {
    return `${(m.used / 1024 ** 3).toFixed(1)} GB / ${(m.limit / 1024 ** 3).toFixed(1)} GB`;
  }
  return `${m.used.toLocaleString()} / ${m.limit.toLocaleString()}`;
}

export function getUnknownReason(m: CapacityMetric): string {
  if (m.key === "vercel_spend") {
    return "Vercel 지출 웹훅이 아직 들어오지 않았습니다(Vercel 대시보드 Spend Management 에서 웹훅 연결 필요)";
  }
  if (m.key === "monthly_visitors") {
    const dates = m.metadata?.missingOrCappedDates as string[] | undefined;
    if (dates && dates.length > 0) {
      return `집계가 빠진 날이 있습니다: ${dates.slice(0, 3).join(", ")}`;
    }
  }
  return "측정 실패";
}

export function formatFirestoreReadsSummary(
  todayReads: number,
  limit: number,
  on: boolean
): string {
  const statusStr = on ? "절약 모드 켜짐" : "절약 모드 꺼짐";
  return `오늘 Firestore 읽기 ${todayReads.toLocaleString()} / 기준 ${limit.toLocaleString()} (${statusStr})`;
}
