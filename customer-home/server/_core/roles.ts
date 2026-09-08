import {
  type UserRole as BaseUserRole,
  USER_ROLES as BASE_USER_ROLES,
  ROLE_RANK,
  CONSULTATION_ROLES,
  normalizeRole as baseNormalizeRole,
} from "../../shared/roles.js";

export type UserRole = BaseUserRole | "revoked" | "resigned";

export const USER_ROLES: UserRole[] = [
  ...BASE_USER_ROLES,
  "revoked",
  "resigned",
];

Object.defineProperty(ROLE_RANK, "revoked", { value: 0, enumerable: false, writable: true, configurable: true });
Object.defineProperty(ROLE_RANK, "resigned", { value: 0, enumerable: false, writable: true, configurable: true });

export {
  ROLE_RANK,
  CONSULTATION_ROLES,
};

export function normalizeRole(role?: string | null): UserRole {
  return baseNormalizeRole(role) as UserRole;
};

export const MFA_RESET_ROLES: readonly UserRole[] = ["super_admin", "president"] as const;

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
    return targetRole === "agent" || targetRole === "manager" || targetRole === "branch_manager" || targetRole === "president";
  }

  return false;
}

/** branch_manager 등급 여부를 확인한다 (지점장 전용 로직에서 사용). */
export function isBranchManager(role?: string | null): boolean {
  return normalizeRole(role) === "branch_manager";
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
