import { ENV, isTest, getProcessEnv } from "./env.js";

export type UserRole = "pending" | "rejected" | "agent" | "manager" | "president" | "developer" | "super_admin";

export const ROLE_RANK: Record<UserRole, number> = {
  pending: 0,
  rejected: 0,
  agent: 1,
  manager: 2,
  president: 3,
  developer: 4,
  super_admin: 5,
};

export function isOwnerClaims(
  claims?: { email?: string | null; email_verified?: boolean; [key: string]: unknown } | null,
  openId?: string
): boolean {
  if (!claims || claims.email_verified !== true) {
    return false;
  }

  const ownerOpenId = (isTest() ? getProcessEnv().OWNER_OPEN_ID : undefined) ?? ENV.ownerOpenId?.trim();
  if (ownerOpenId && openId && openId === ownerOpenId) {
    return true;
  }

  const rawEmails = (isTest() ? getProcessEnv().OWNER_EMAILS : undefined) ?? ENV.ownerEmails ?? "";
  const ownerEmails = rawEmails
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const userEmail = (claims.email ?? "").trim().toLowerCase();
  if (userEmail && ownerEmails.includes(userEmail)) {
    return true;
  }

  return false;
}
