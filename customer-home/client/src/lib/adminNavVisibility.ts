import { normalizeRole } from "@shared/roles";
import { isNavVisible, NAV_FLAG_MAP } from "@shared/adminNavFlags";
import { MENU_FLAG_KEYS } from "@shared/adminMenuFlags";
import { ADMIN_BASE } from "./adminPath";
import { NAV_GROUPS, ROLE_RANK, type NavGroup, type NavItem } from "./adminNavGroups";

// MENUFLAG2: 사이드바와 첫 화면 이동이 같은 규칙으로 "이 사람에게 보이는 메뉴"를 고른다.
export type VisibleNavGroup = NavGroup & { visibleItems: NavItem[] };

export function buildNavFlagRecord(isEnabled: (key: string) => boolean): Record<string, boolean> {
  const rec: Record<string, boolean> = {};
  for (const key of [...Object.values(NAV_FLAG_MAP), ...MENU_FLAG_KEYS]) rec[key] = isEnabled(key);
  return rec;
}

export function visibleNavGroups(
  userRole: string,
  menuGrants: Record<string, boolean> | undefined,
  flags: Record<string, boolean>,
): VisibleNavGroup[] {
  const userRank = ROLE_RANK[normalizeRole(userRole)] ?? 0;
  return NAV_GROUPS.map((group) => {
    if (group.id === "super_admin" && userRank < (ROLE_RANK.super_admin ?? 5)) {
      return { ...group, visibleItems: [] };
    }
    const visibleItems = group.items
      .filter((item) => {
        if (menuGrants && typeof menuGrants === "object" && item.menuId) return menuGrants[item.menuId] === true;
        return userRank >= (ROLE_RANK[item.minRole] ?? 0);
      })
      .filter((item) => isNavVisible(item.href.slice(ADMIN_BASE.length) || "/", flags));
    return { ...group, visibleItems };
  }).filter((g) => g.visibleItems.length > 0);
}

export function firstVisibleNavHref(
  userRole: string,
  menuGrants: Record<string, boolean> | undefined,
  flags: Record<string, boolean>,
): string | null {
  for (const group of visibleNavGroups(userRole, menuGrants, flags)) {
    const item = group.visibleItems.find((i) => i.href !== ADMIN_BASE);
    if (item) return item.href;
  }
  return null;
}
