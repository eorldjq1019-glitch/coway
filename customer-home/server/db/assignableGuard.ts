import { TRPCError } from "@trpc/server";
import * as adminUsers from "./admin.users.js";
import * as dbAll from "../db.js";
import { isTestAccountEmail } from "../../shared/testAccount.js";

export const NOT_ASSIGNABLE_ERR_MSG = "점검 계정이나 비활성 계정에는 상담을 배정할 수 없습니다.";

function hasExport(mod: any, name: string): boolean {
  try {
    return Object.getOwnPropertyNames(mod).includes(name);
  } catch {
    return false;
  }
}

async function lookupUser(openId: string) {
  if (hasExport(dbAll, "getUserByOpenId")) {
    try {
      const u = await (dbAll as any).getUserByOpenId(openId);
      if (u) return u;
    } catch { /* fallback */ }
  }
  if (hasExport(adminUsers, "getUserByOpenId") || typeof (adminUsers as any).getUserByOpenId === "function") {
    return await (adminUsers as any).getUserByOpenId(openId);
  }
  return undefined;
}

/**
 * AS1: 상담 배정 대상자 서버 검증 가드
 * 대상이 없거나, systemAccount === true, .local 이메일, role이 pending/rejected이면 거부.
 * null / undefined / 빈문자열(배정 해제)은 허용.
 */
export async function assertAssignableUser(userIdOrOpenId: string | null | undefined): Promise<void> {
  if (userIdOrOpenId == null || userIdOrOpenId === "") return;
  const trimmed = userIdOrOpenId.trim();
  if (!trimmed) return;

  const user = await lookupUser(trimmed);
  if (!user) {
    throw new TRPCError({ code: "BAD_REQUEST", message: NOT_ASSIGNABLE_ERR_MSG });
  }

  const isSystem = (user as any).systemAccount === true;
  const isTest = isTestAccountEmail(user.email);
  const isPendingOrRejected = user.role === "pending" || user.role === "rejected";

  if (isSystem || isTest || isPendingOrRejected) {
    throw new TRPCError({ code: "BAD_REQUEST", message: NOT_ASSIGNABLE_ERR_MSG });
  }
}
