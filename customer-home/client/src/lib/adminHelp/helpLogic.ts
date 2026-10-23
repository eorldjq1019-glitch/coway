import { ROLE_RANK } from "../../../../shared/roles";
import { ADMIN_BASE } from "../adminPath";
import { SCREEN_HELP } from "./screens";
import type { HelpLine, Role, ScreenHelp } from "./types";

export function normalizeAdminPath(pathname?: string | null): string | null {
  if (!pathname) return null;
  const withoutHash = pathname.split("#")[0] ?? "";
  const cleanPath = withoutHash.split("?")[0] ?? "";
  const trimmed = cleanPath.trim().replace(/\/+$/, "");
  if (!trimmed.startsWith(ADMIN_BASE)) {
    return null;
  }
  const rest = trimmed.slice(ADMIN_BASE.length);
  if (!rest || rest === "/") {
    return "/";
  }
  return rest.startsWith("/") ? rest : `/${rest}`;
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

const PARTNER_SUBPATHS = new Set([
  "/partner-content",
  "/partner-campaigns",
  "/partner-messages",
  "/partner-analytics",
  "/partner-frontend",
  "/partner-settings",
]);

export function getScreenHelp(pathname?: string | null): ScreenHelp | undefined {
  const norm = normalizeAdminPath(pathname);
  if (!norm) return undefined;
  const targetPath = PARTNER_SUBPATHS.has(norm) ? "/partner-hub" : norm;
  return SCREEN_HELP[targetPath];
}

export function seenKey(route: string, sourceHash: string): string {
  return `admin-help-seen:${route}:${sourceHash}`;
}
