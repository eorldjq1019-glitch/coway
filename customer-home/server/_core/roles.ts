export type UserRole = "pending" | "rejected" | "agent" | "manager" | "president" | "developer" | "super_admin";

export const ROLE_RANK: Record<UserRole, number> = {
  pending: 0,
  rejected: 0,
  agent: 1,
  manager: 2,
  president: 3,
  /** DEPRECATED: developer is merged into super_admin (rank 5) */
  developer: 5,
  super_admin: 5,
};

export const MFA_RESET_ROLES: readonly UserRole[] = ["super_admin", "president", "developer"] as const;

export function normalizeRole(role?: UserRole | string | null): UserRole {
  if (role === "developer") return "super_admin";
  return (role as UserRole) || "pending";
}

export function canResetMfa(
  actor: UserRole | { id?: string; openId?: string; role: UserRole | string },
  target: UserRole | { id?: string; openId?: string; role: UserRole | string }
): boolean {
  const actorObj = typeof actor === "string" ? { id: "actor", role: actor } : actor;
  const targetObj = typeof target === "string" ? { id: "target", role: target } : target;

  const actorId = actorObj.openId || actorObj.id;
  const targetId = targetObj.openId || targetObj.id;

  if (actorId && targetId && actorId === targetId) {
    return false;
  }

  const actorRole = normalizeRole(actorObj.role);
  const targetRole = normalizeRole(targetObj.role);

  if (!MFA_RESET_ROLES.includes(actorRole)) {
    return false;
  }

  if (actorRole === "super_admin") {
    return true;
  }

  if (actorRole === "president") {
    return targetRole === "agent" || targetRole === "manager" || targetRole === "president";
  }

  return false;
}

export function isOwnerClaims(
  claims?: { email?: string | null; email_verified?: boolean; [key: string]: unknown } | null,
  openId?: string
): boolean {
  if (!claims || claims.email_verified !== true) {
    return false;
  }

  const procEnv = (typeof process !== "undefined" && process.env) ? process.env : {} as Record<string, string | undefined>;
  const ownerOpenId = procEnv.OWNER_OPEN_ID;
  if (ownerOpenId && openId && openId === ownerOpenId) {
    return true;
  }

  const rawEmails = procEnv.OWNER_EMAILS ?? "";
  const ownerEmails = rawEmails
    .split(",")
    .map((e: string) => e.trim().toLowerCase())
    .filter(Boolean);

  const userEmail = (claims.email ?? "").trim().toLowerCase();
  if (userEmail && ownerEmails.includes(userEmail)) {
    return true;
  }

  return false;
}
