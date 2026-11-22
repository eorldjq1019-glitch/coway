// MENUFLAG2: 왼쪽 메뉴 묶음을 펼치거나 접은 상태를 이 브라우저에 기억한다. 저장소가 막히면 기억 없이 기본값으로 돈다.
export const NAV_OPEN_KEY = "coway-admin-nav-open";

export function readNavOpen(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(NAV_OPEN_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([, v]) => typeof v === "boolean")) as Record<string, boolean>;
  } catch {
    return {};
  }
}

export function writeNavOpen(groupId: string, open: boolean): void {
  try {
    localStorage.setItem(NAV_OPEN_KEY, JSON.stringify({ ...readNavOpen(), [groupId]: open }));
  } catch {
    // 저장소가 막힌 브라우저: 기억하지 않는다
  }
}
