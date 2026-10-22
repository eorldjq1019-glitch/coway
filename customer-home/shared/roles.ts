export type UserRole =
  | "pending"
  | "rejected"
  | "agent"
  | "manager"
  | "branch_manager"
  | "president"
  | "super_admin";

export const USER_ROLES: UserRole[] = [
  "pending",
  "rejected",
  "agent",
  "manager",
  "branch_manager",
  "president",
  "super_admin",
];

export const ROLE_RANK: Record<UserRole, number> & Record<string, number | undefined> = {
  pending: 0,
  rejected: 0,
  agent: 1,
  manager: 2,
  branch_manager: 3,
  president: 4,
  super_admin: 5,
};

export const FIELD_STAFF_ROLES: UserRole[] = ["agent", "manager", "branch_manager"];

export const CONSULTATION_ROLES: UserRole[] = [
  "agent",
  "manager",
  "branch_manager",
  "president",
  "super_admin",
];

export function normalizeRole(role?: string | null): UserRole {
  if (role === "developer") return "super_admin"; // normalizeRole alias
  return (role as UserRole) || "pending";
}

export const MFA_REQUIRED_ROLES = ["agent", "manager", "branch_manager", "president", "super_admin"] as const;

export function isMfaRequiredRole(role: unknown): boolean {
  if (typeof role !== "string") return false;
  return (MFA_REQUIRED_ROLES as readonly string[]).includes(role);
}
