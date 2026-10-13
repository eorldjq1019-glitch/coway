/**
 * listSort.ts — 관리자 목록 정렬 순수 함수 유틸리티
 * PLAN: FX-R1 Task 1
 */

export function toMs(v: unknown): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === "number") {
    return Number.isFinite(v) ? v : 0;
  }
  if (v instanceof Date) {
    const t = v.getTime();
    return Number.isNaN(t) ? 0 : t;
  }
  if (typeof v === "object") {
    const obj = v as Record<string, unknown>;
    if (typeof obj.toDate === "function") {
      try {
        const d = (obj.toDate as () => unknown)();
        if (d instanceof Date && !Number.isNaN(d.getTime())) {
          return d.getTime();
        }
      } catch {
        return 0;
      }
    }
    if (typeof obj.seconds === "number" && Number.isFinite(obj.seconds)) {
      const nano = typeof obj.nanoseconds === "number" && Number.isFinite(obj.nanoseconds) ? obj.nanoseconds : 0;
      return obj.seconds * 1000 + Math.floor(nano / 1_000_000);
    }
    if (typeof obj._seconds === "number" && Number.isFinite(obj._seconds)) {
      const nano = typeof obj._nanoseconds === "number" && Number.isFinite(obj._nanoseconds) ? obj._nanoseconds : 0;
      return obj._seconds * 1000 + Math.floor(nano / 1_000_000);
    }
  }
  if (typeof v === "string") {
    const trimmed = v.trim();
    if (!trimmed) return 0;
    const parsed = Date.parse(trimmed);
    if (!Number.isNaN(parsed)) return parsed;
    const num = Number(trimmed);
    if (Number.isFinite(num)) return num;
    return 0;
  }
  return 0;
}

export function sortByDateDesc<T>(list: T[], get: (x: T) => unknown): T[] {
  return [...list].sort((a, b) => toMs(get(b)) - toMs(get(a)));
}

export function sortByDateAsc<T>(list: T[], get: (x: T) => unknown): T[] {
  return [...list].sort((a, b) => toMs(get(a)) - toMs(get(b)));
}

export function sortByNameKo<T>(list: T[], get: (x: T) => string | null | undefined): T[] {
  return [...list].sort((a, b) => {
    const valA = get(a);
    const valB = get(b);
    const nameA = typeof valA === "string" ? valA.trim() : "";
    const nameB = typeof valB === "string" ? valB.trim() : "";
    if (!nameA && !nameB) return 0;
    if (!nameA) return 1;
    if (!nameB) return -1;
    return nameA.localeCompare(nameB, "ko");
  });
}

export function sortUpcomingFirst<T>(list: T[], get: (x: T) => unknown, now = Date.now()): T[] {
  return [...list].sort((a, b) => {
    const msA = toMs(get(a));
    const msB = toMs(get(b));
    const isUpcomingA = msA >= now;
    const isUpcomingB = msB >= now;
    if (isUpcomingA && !isUpcomingB) return -1;
    if (!isUpcomingA && isUpcomingB) return 1;
    if (isUpcomingA && isUpcomingB) {
      return msA - msB;
    }
    return msB - msA;
  });
}

export const MESSAGE_ACTIVE = ["failed", "ready", "scheduled", "draft", "sending"] as const;

export function sortMessageJobs<T extends { status?: string; scheduledAt?: unknown }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const statusA = a.status ?? "";
    const statusB = b.status ?? "";
    const rankA = MESSAGE_ACTIVE.indexOf(statusA as any);
    const rankB = MESSAGE_ACTIVE.indexOf(statusB as any);
    const isActiveA = rankA !== -1;
    const isActiveB = rankB !== -1;

    if (isActiveA && !isActiveB) return -1;
    if (!isActiveA && isActiveB) return 1;

    if (isActiveA && isActiveB) {
      if (rankA !== rankB) {
        return rankA - rankB;
      }
      return toMs(a.scheduledAt) - toMs(b.scheduledAt);
    }

    return toMs(b.scheduledAt) - toMs(a.scheduledAt);
  });
}
