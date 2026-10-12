import { ROLE_RANK } from "../../../../shared/roles";
import { SCREEN_HELP } from "./screens";
import type { HelpLine, Role, ScreenHelp } from "./types";

export function normalizeAdminPath(pathname?: string | null): string {
  if (!pathname) return "/admin";
  const withoutHash = pathname.split("#")[0] ?? "";
  const cleanPath = withoutHash.split("?")[0] ?? "";
  const trimmed = cleanPath.trim().replace(/\/+$/, "");
  if (!trimmed || trimmed === "/admin") return "/admin";
  return trimmed;
}

export function filterByRole(
  lines: HelpLine[] | undefined,
  role?: string | null
): HelpLine[] {
  if (!lines || lines.length === 0) return [];
  const userRank = role ? ROLE_RANK[role] : undefined;

  return lines.filter((line) => {
    if (!line.minRole) return true;
    if (userRank === undefined) return false;
    const requiredRank = ROLE_RANK[line.minRole as Role];
    if (requiredRank === undefined) return false;
    return userRank >= requiredRank;
  });
}

export function getScreenHelp(pathname?: string | null): ScreenHelp | undefined {
  const norm = normalizeAdminPath(pathname);
  return SCREEN_HELP[norm];
}

export function seenKey(route: string, sourceHash: string): string {
  return `admin-help-seen:${route}:${sourceHash}`;
}
