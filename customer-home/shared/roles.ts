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

export const CONSULTATION_ROLES: UserRole[] = [
  "agent",
  "manager",
  "president",
  "super_admin",
];

export function normalizeRole(role?: string | null): UserRole {
  if (role === "developer") return "super_admin"; // normalizeRole alias
  return (role as UserRole) || "pending";
}
