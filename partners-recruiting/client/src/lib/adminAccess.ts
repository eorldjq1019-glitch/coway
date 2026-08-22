export type StaffRole = "agent" | "manager" | "admin";

export const adminRouteRoles: Record<string, StaffRole[]> = {
  "/admin": ["agent", "manager", "admin"],
  "/admin/leads": ["agent", "manager", "admin"],
  "/admin/messages": ["agent", "manager", "admin"],
  "/admin/content": ["manager", "admin"],
  "/admin/campaigns": ["manager", "admin"],
  "/admin/referrals": ["manager", "admin"],
  "/admin/referral-performance": ["manager", "admin"],
  "/admin/settings": ["admin"],
};

export function canAccessAdminRoute(role: string | null | undefined, path: string) {
  const allowedRoles = adminRouteRoles[path] ?? ["admin"];
  return Boolean(role && allowedRoles.includes(role as StaffRole));
}
