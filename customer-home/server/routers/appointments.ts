import { z } from "zod";
import crypto from "crypto";
import { TRPCError } from "@trpc/server";
import { agentProcedure, managerProcedure, publicProcedure, router } from "../_core/trpc.js";
import { ENV } from "../_core/env.js";
import { createAppointment, listAppointments, getUpcomingAppointmentsForNotification } from "../db/appointments.js";
import { submitSatisfaction, getSatisfactionByConsultation } from "../db/satisfaction.js";
import { saveEstimate, getLatestEstimate } from "../db/estimates.js";
import { getConsultationRequestByPortalToken, getConsultationRequestById } from "../db/crm.js";
import { canAccessLead } from "../../shared/leadAccess.js";
import { assertRateLimit } from "../rateLimit.js";

export const appointmentsRouter = router({
  create: agentProcedure
    .input(
      z.object({
        consultationId: z.string(),
        customerName: z.string(),
        phone: z.string(),
        address: z.string().optional(),
        type: z.enum(["installation", "home_visit"]),
        startAt: z.string().datetime(),
        endAt: z.string().datetime(),
        agentId: z.string(),
        agentName: z.string().optional(),
        notes: z.string().optional(),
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
        leadAssigneeId: lead.assigneeId ?? null,
      });
      if (!check.allowed) throw new TRPCError({ code: "FORBIDDEN", message: check.reason });
      const id = await createAppointment({
        consultationId: input.consultationId,
        customerName: input.customerName,
        phone: input.phone,
        address: input.address,
        type: input.type,
        startAt: new Date(input.startAt),
        endAt: new Date(input.endAt),
        agentId: input.agentId,
        agentName: input.agentName || ctx.user?.name || undefined,
        notes: input.notes,
      });
      return { success: true, appointmentId: id };
    }),

  list: agentProcedure
    .input(
      z
        .object({
          start: z.string().datetime().optional(),
          end: z.string().datetime().optional(),
          agentId: z.string().optional(),
        })
        .optional()
    )
    .query(async ({ input }) => {
      const start = input?.start ? new Date(input.start) : undefined;
      const end = input?.end ? new Date(input.end) : undefined;
      return listAppointments({ start, end, agentId: input?.agentId });
    }),

  getUpcomingAlerts: agentProcedure.query(async () => {
    const all = await listAppointments({});
    return getUpcomingAppointmentsForNotification(all);
  }),

  issueCalendarToken: managerProcedure
    .input(z.object({ assigneeId: z.string().min(1), expiresInHours: z.number().default(168) }))
    .mutation(async ({ input }) => {
      const secret = ENV.calendarFeedSecret;
      if (!secret) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "CALENDAR_FEED_SECRET is not configured." });
      }
      const expiresAt = Date.now() + (input.expiresInHours || 168) * 3600 * 1000;
      const sig = crypto.createHmac("sha256", secret).update(`${input.assigneeId}:${expiresAt}`).digest("hex");
      const token = `${input.assigneeId}.${expiresAt}.${sig}`;
      return { token, url: `/api/calendar.ics?token=${encodeURIComponent(token)}` };
    }),

  // 견적 재생성 및 서브컬렉션 저장
  saveEstimate: agentProcedure
    .input(
      z.object({
        consultationId: z.string(),
        planJson: z.record(z.string(), z.unknown()),
        monthlyTotal: z.number(),
        pdfUrl: z.string().optional(),
        notes: z.string().optional(),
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
        leadAssigneeId: lead.assigneeId ?? null,
      });
      if (!check.allowed) throw new TRPCError({ code: "FORBIDDEN", message: check.reason });
      const id = await saveEstimate({
        consultationId: input.consultationId,
        planJson: input.planJson,
        monthlyTotal: input.monthlyTotal,
        pdfUrl: input.pdfUrl,
        notes: input.notes,
        createdBy: ctx.user?.openId || "agent",
      });
      return { success: true, estimateId: id };
    }),

  getLatestEstimate: publicProcedure
    .input(z.object({ portalToken: z.string().min(24).max(48) }))
    .query(async ({ input }) => {
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) {
        throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      }
      return getLatestEstimate(String(consultation.id));
    }),

  getLatestEstimateByConsultationId: agentProcedure
    .input(z.object({ consultationId: z.string() }))
    .query(async ({ input, ctx }) => {
      const lead = await getConsultationRequestById(input.consultationId);
      if (!lead) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
      const check = canAccessLead({
        actorRole: ctx.user?.role ?? "",
        actorOpenId: ctx.user?.openId ?? "",
        actorBranchId: ctx.user?.branchId ?? null,
        leadBranchId: (lead as any).branchId ?? null,
        leadAssigneeId: lead.assigneeId ?? null,
      });
      if (!check.allowed) throw new TRPCError({ code: "FORBIDDEN", message: check.reason });
      return getLatestEstimate(input.consultationId);
    }),

  // 고객 만족도 평가
  submitSatisfaction: publicProcedure
    .input(
      z.object({
        portalToken: z.string().min(24).max(48),
        rating: z.number().min(1).max(5),
        comment: z.string().max(500).optional(),
        customerName: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`satisfaction:${ip}`, { maxRequests: 10, windowMs: 60 * 60 * 1000 });
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      const id = await submitSatisfaction({
        consultationId: String(consultation.id),
        rating: input.rating,
        comment: input.comment,
        customerName: input.customerName || consultation.name,
      });
      return { success: true, surveyId: id };
    }),

  getSatisfaction: publicProcedure
    .input(z.object({ portalToken: z.string().min(24).max(48) }))
    .query(async ({ input }) => {
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) {
        throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      }
      return getSatisfactionByConsultation(String(consultation.id));
    }),

  getSatisfactionByConsultationId: agentProcedure
    .input(z.object({ consultationId: z.string() }))
    .query(async ({ input, ctx }) => {
      const lead = await getConsultationRequestById(input.consultationId);
      if (!lead) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
      const check = canAccessLead({
        actorRole: ctx.user?.role ?? "",
        actorOpenId: ctx.user?.openId ?? "",
        actorBranchId: ctx.user?.branchId ?? null,
        leadBranchId: (lead as any).branchId ?? null,
        leadAssigneeId: lead.assigneeId ?? null,
      });
      if (!check.allowed) throw new TRPCError({ code: "FORBIDDEN", message: check.reason });
      return getSatisfactionByConsultation(input.consultationId);
    }),
});
