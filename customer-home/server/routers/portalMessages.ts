import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, agentProcedure, router } from "../_core/trpc.js";
import { assertRateLimit } from "../rateLimit.js";
import {
  sendPortalMessage,
  listPortalMessages,
  markPortalMessagesAsRead,
} from "../db/portalMessages.js";
import { getConsultationRequestByPortalToken, getConsultationRequestById } from "../db/crm.js";
import { canAccessLead } from "../../shared/leadAccess.js";
import { leadAssigneeOf } from "../leadAccessHelpers.js";

export const portalMessagesRouter = router({
  send: publicProcedure
    .input(
      z.object({
        portalToken: z.string().min(24).max(48),
        text: z.string().trim().min(1).max(1000),
        clientMessageId: z.string().uuid().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`portal_msg:${ip}`, { maxRequests: 20, windowMs: 15 * 60 * 1000 });
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) {
        throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      }
      await assertRateLimit(`portal_msg:${consultation.id}`, { maxRequests: 20, windowMs: 15 * 60 * 1000 });
      return await sendPortalMessage(
        String(consultation.id),
        {
          sender: "customer",
          senderName: (consultation as any).name || (consultation as any).customerName || "고객",
          text: input.text,
        },
        input.clientMessageId
      );
    }),

  list: publicProcedure
    .input(z.object({ portalToken: z.string().min(24).max(48) }))
    .query(async ({ input, ctx }) => {
      const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`portal-msg-list:${ip}`, { maxRequests: 60, windowMs: 60 * 1000 });
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) {
        throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      }
      const msgs = await listPortalMessages(String(consultation.id));
      return msgs.map((m) => ({
        id: m.id,
        sender: m.sender,
        senderName: m.senderName,
        text: m.text,
        read: m.read,
        createdAt: m.createdAt,
      }));
    }),

  markRead: publicProcedure
    .input(
      z.object({
        portalToken: z.string().min(24).max(48),
        reader: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`portal-markread:${ip}`, { maxRequests: 60, windowMs: 60 * 1000 });
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) {
        throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      }
      return await markPortalMessagesAsRead(String(consultation.id), "customer");
    }),

  // 상담원/관리자 전용 프로시저 (IDOR 방어: agentProcedure)
  sendByConsultationId: agentProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
        sender: z.enum(["customer", "agent"]).optional(),
        senderName: z.string().min(1).max(64).optional(),
        text: z.string().trim().min(1).max(1000),
        clientMessageId: z.string().uuid().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const lead = await getConsultationRequestById(input.consultationId);
      if (!lead) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
      const check = canAccessLead({
        actorRole: ctx.user?.role ?? "",
        actorOpenId: ctx.user?.openId ?? "",
        actorBranchId: ctx.user?.branchId ?? null,
        leadBranchId: (lead as any).branchId ?? null,
        leadAssigneeId: leadAssigneeOf(lead),
      });
      if (!check.allowed) throw new TRPCError({ code: "FORBIDDEN", message: check.reason });
      return await sendPortalMessage(
        input.consultationId,
        {
          sender: "agent",
          senderName: "담당 플래너",
          text: input.text,
        },
        input.clientMessageId
      );
    }),

  listByConsultationId: agentProcedure
    .input(z.object({ consultationId: z.string().min(1) }))
    .query(async ({ input, ctx }) => {
      const lead = await getConsultationRequestById(input.consultationId);
      if (!lead) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
      const check = canAccessLead({
        actorRole: ctx.user?.role ?? "",
        actorOpenId: ctx.user?.openId ?? "",
        actorBranchId: ctx.user?.branchId ?? null,
        leadBranchId: (lead as any).branchId ?? null,
        leadAssigneeId: leadAssigneeOf(lead),
      });
      if (!check.allowed) throw new TRPCError({ code: "FORBIDDEN", message: check.reason });
      return await listPortalMessages(input.consultationId);
    }),

  markReadByConsultationId: agentProcedure
    .input(
      z.object({
        consultationId: z.string().min(1),
        reader: z.enum(["customer", "agent"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const lead = await getConsultationRequestById(input.consultationId);
      if (!lead) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
      const check = canAccessLead({
        actorRole: ctx.user?.role ?? "",
        actorOpenId: ctx.user?.openId ?? "",
        actorBranchId: ctx.user?.branchId ?? null,
        leadBranchId: (lead as any).branchId ?? null,
        leadAssigneeId: leadAssigneeOf(lead),
      });
      if (!check.allowed) throw new TRPCError({ code: "FORBIDDEN", message: check.reason });
      return await markPortalMessagesAsRead(input.consultationId, input.reader);
    }),
});

export default portalMessagesRouter;
