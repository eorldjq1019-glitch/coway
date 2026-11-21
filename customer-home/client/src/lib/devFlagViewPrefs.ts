// 기능 스위치 화면 보기 설정(FLAGBULK1) — 이 브라우저에서만 기억, 실패해도 화면은 기본값으로.
const COLLAPSED_KEY = "coway.devFlags.collapsedGroups";
const COMPACT_KEY = "coway.devFlags.compact";

export function readCollapsedGroups(): string[] {
  try {
    const raw = window.localStorage.getItem(COLLAPSED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function writeCollapsedGroups(categories: readonly string[]): void {
  try {
    window.localStorage.setItem(COLLAPSED_KEY, JSON.stringify(categories));
  } catch {
    /* 저장 못 해도 화면 동작은 유지 */
  }
}

export function readCompact(): boolean {
  try {
    return window.localStorage.getItem(COMPACT_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeCompact(compact: boolean): void {
  try {
    window.localStorage.setItem(COMPACT_KEY, compact ? "1" : "0");
  } catch {
    /* 저장 못 해도 화면 동작은 유지 */
  }
}
