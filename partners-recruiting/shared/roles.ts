export type UserRole =
  | "pending"
  | "rejected"
  | "agent"
  | "manager"
  | "president"
  | "developer"
  | "super_admin";

export const USER_ROLES: UserRole[] = [
  "pending",
  "rejected",
  "agent",
  "manager",
  "president",
  "developer",
  "super_admin",
];

export const ROLE_RANK: Record<UserRole, number> = {
  pending: 0,
  rejected: 0,
  agent: 1,
  manager: 2,
  president: 3,
  developer: 4,
  super_admin: 5,
};

export const CONSULTATION_ROLES: UserRole[] = [
  "agent",
  "manager",
  "president",
  "developer",
  "super_admin",
];
