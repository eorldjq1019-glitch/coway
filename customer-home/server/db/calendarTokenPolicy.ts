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
  ctxUser: { role?: string; branchId?: string | null; openId?: string; id?: string; sessionVersion?: number } | undefined | null,
  input: CalendarTokenInput
) {
  const callerRole = ctxUser?.role ?? "";
  const isPresident = callerRole === "president" || callerRole === "super_admin";

  let subject: string;
  let sv = 1;

  if (input.assigneeId === "all") {
    if (!isPresident) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "전체 일정 캘린더 링크는 총괄 관리자만 발급할 수 있습니다.",
      });
    }
    const callerOpenId = ctxUser?.openId ?? "";
    if (!callerOpenId) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "인증되지 않은 사용자입니다.",
      });
    }
    subject = `all~${callerOpenId}`;
    const caller = await getUserByOpenId(callerOpenId);
    sv = caller?.sessionVersion ?? ctxUser?.sessionVersion ?? 1;
  } else {
    if (!isPresident) {
      const callerBranch = ctxUser?.branchId;
      if (!callerBranch) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "소속 지점이 없는 계정은 캘린더 링크를 만들 수 없습니다.",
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
      subject = input.assigneeId;
      sv = target.sessionVersion ?? 1;
    } else {
      const target = await getUserByOpenId(input.assigneeId);
      if (!target) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "존재하지 않는 담당자입니다.",
        });
      }
      subject = input.assigneeId;
      sv = target.sessionVersion ?? 1;
    }
  }

  const secret = ENV.calendarFeedSecret;
  if (!secret) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "CALENDAR_FEED_SECRET is not configured.",
    });
  }

  const hours = input.expiresInHours ?? 168;
  const expiresAt = Date.now() + hours * 3600 * 1000;
  const subjectB64 = Buffer.from(subject, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${subjectB64}:${expiresAt}:${sv}`)
    .digest("hex");
  const token = `${subjectB64}.${expiresAt}.${sv}.${sig}`;

  return { token, url: `/api/calendar.ics?token=${encodeURIComponent(token)}` };
}
