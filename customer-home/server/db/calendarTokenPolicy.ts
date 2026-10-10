import { z } from "zod";
import crypto from "crypto";
import { TRPCError } from "@trpc/server";
import { ENV } from "../_core/env.js";
import { getUserByOpenId } from "./admin.users.js";

export const calendarTokenInputSchema = z.object({
  assigneeId: z.string().min(1),
  expiresInHours: z.number().int().min(1).max(720).default(168),
});

export type CalendarTokenInput = z.infer<typeof calendarTokenInputSchema>;

export async function issueCalendarTokenPolicy(
  ctxUser: { role?: string; branchId?: string | null; openId?: string; id?: string } | undefined | null,
  input: CalendarTokenInput
) {
  const callerRole = ctxUser?.role ?? "";
  const isPresident = callerRole === "president" || callerRole === "super_admin";

  if (!isPresident) {
    const callerBranch = ctxUser?.branchId;
    if (!callerBranch) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "소속 지점이 없는 계정은 캘린더 링크를 만들 수 없습니다.",
      });
    }

    if (input.assigneeId === "all") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "전체 일정 캘린더 링크는 총괄 관리자만 발급할 수 있습니다.",
      });
    }

    const target = await getUserByOpenId(input.assigneeId);
    if (!target) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "존재하지 않는 담당자입니다.",
      });
    }

    if (target.branchId !== callerBranch) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "소속 지점의 담당자 일정만 발급할 수 있습니다.",
      });
    }
  } else {
    if (input.assigneeId !== "all") {
      const target = await getUserByOpenId(input.assigneeId);
      if (!target) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "존재하지 않는 담당자입니다.",
        });
      }
    }
  }

  const secret = process.env.CALENDAR_FEED_SECRET || ENV.calendarFeedSecret;
  if (!secret) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "CALENDAR_FEED_SECRET is not configured.",
    });
  }

  const hours = input.expiresInHours ?? 168;
  const expiresAt = Date.now() + hours * 3600 * 1000;
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${input.assigneeId}:${expiresAt}`)
    .digest("hex");
  const token = `${input.assigneeId}.${expiresAt}.${sig}`;

  return { token, url: `/api/calendar.ics?token=${encodeURIComponent(token)}` };
}
