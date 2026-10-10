import { z } from "zod";
import crypto from "crypto";
import { TRPCError } from "@trpc/server";
import { agentProcedure, managerProcedure, publicProcedure, router } from "../_core/trpc.js";
import { ENV } from "../_core/env.js";
import { createAppointment, listAppointments, getUpcomingAppointmentsForNotification } from "../db/appointments.js";
import { submitSatisfaction, getSatisfactionByConsultation } from "../db/satisfaction.js"; import { decryptLeadField } from "../db/leadCrypto.js";
import { saveEstimate, getLatestEstimate } from "../db/estimates.js";
import { getConsultationRequestByPortalToken } from "../db/crm.js";
import { assertRateLimit } from "../rateLimit.js";
import { getClientIp } from "./securityMfa.js";
import { assertLeadAccessById, resolveBranchScope } from "../leadAccessHelpers.js";
import { getUserByOpenId } from "../db/admin.users.js";

export const appointmentsRouter = router({
  create: agentProcedure
    .input(z.object({
      consultationId: z.string(), customerName: z.string(), phone: z.string(),
      address: z.string().optional(), type: z.enum(["installation", "home_visit"]),
      startAt: z.string().datetime(), endAt: z.string().datetime(),
      agentId: z.string(), agentName: z.string().optional(), notes: z.string().optional(),
    }).refine((v) => { const s = new Date(v.startAt).getTime(), e = new Date(v.endAt).getTime(); return !isNaN(s) && !isNaN(e) && e > s && e - s <= 24 * 60 * 60 * 1000; }, { message: "예약 종료가 시작보다 뒤여야 하고 24시간을 넘을 수 없습니다." }))
    .mutation(async ({ input, ctx }) => {
      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
      const callerOpenId = ctx.user?.openId ?? "";
      const callerRole = ctx.user?.role ?? "agent";
      const isPresident = callerRole === "president" || callerRole === "super_admin";
      const isManager = ["manager", "branch_manager", "president", "super_admin"].includes(callerRole);

      if (!isManager && input.agentId !== callerOpenId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "다른 상담원의 일정은 등록할 수 없습니다." });
      }

      const target = await getUserByOpenId(input.agentId);
      if (!target) {
        throw new TRPCError({ code: "FORBIDDEN", message: "존재하지 않는 담당자" });
      }

      if (!isPresident) {
        const callerBranch = ctx.user?.branchId;
        if (!callerBranch || target.branchId !== callerBranch) {
          throw new TRPCError({ code: "FORBIDDEN", message: "소속 지점의 사용자에게만 일정을 배정할 수 있습니다." });
        }
      }

      const activeRoles = ["agent", "manager", "branch_manager", "president", "super_admin"];
      const targetRole = target.role ?? "";
      if (!activeRoles.includes(targetRole)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "활성 상태의 담당자만 일정을 배정할 수 있습니다." });
      }
      if (((target as any).status ?? "active") !== "active") throw new TRPCError({ code: "FORBIDDEN", message: "활성 상태의 담당자만 일정을 배정할 수 있습니다." });

      if (!target.branchId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "담당자에 소속 지점이 없습니다" });
      }

      const id = await createAppointment({
        consultationId: input.consultationId,
        branchId: target.branchId,
        customerName: input.customerName,
        phone: input.phone,
        address: input.address ?? null as any,
        type: input.type,
        startAt: new Date(input.startAt),
        endAt: new Date(input.endAt),
        agentId: input.agentId,
        agentName: (input.agentName || ctx.user?.name || null) as any,
        notes: input.notes ?? null as any,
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
    .query(async ({ input, ctx }) => {
      const scope = resolveBranchScope(ctx.user);
      const start = input?.start ? new Date(input.start) : undefined;
      const end = input?.end ? new Date(input.end) : undefined;
      return listAppointments({
        start,
        end,
        agentId: input?.agentId,
        branchId: scope.kind === "only" ? scope.branchId : undefined,
      });
    }),

  getUpcomingAlerts: agentProcedure.query(async ({ ctx }) => {
    const scope = resolveBranchScope(ctx.user);
    const all = await listAppointments({
      branchId: scope.kind === "only" ? scope.branchId : undefined,
    });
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
      await assertLeadAccessById(input.consultationId, ctx.user);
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
    .query(async ({ input, ctx }) => {
      await assertRateLimit(`token:appointments.getLatestEstimate:${getClientIp(ctx.req)}`, { maxRequests: 30, windowMs: 60 * 1000 });
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) {
        throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      }
      return getLatestEstimate(String(consultation.id));
    }),

  getLatestEstimateByConsultationId: agentProcedure
    .input(z.object({ consultationId: z.string() }))
    .query(async ({ input, ctx }) => {
      await assertLeadAccessById(input.consultationId, ctx.user);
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
      const rawDec = consultation?.name ? decryptLeadField(consultation.name, false) : undefined;
      const id = await submitSatisfaction({ consultationId: String(consultation.id), rating: input.rating, comment: input.comment, customerName: input.customerName || (rawDec && rawDec !== "[복호화 오류]" ? rawDec : undefined) });
      return { success: true, surveyId: id };
    }),

  getSatisfaction: publicProcedure
    .input(z.object({ portalToken: z.string().min(24).max(48) }))
    .query(async ({ input, ctx }) => {
      await assertRateLimit(`token:appointments.getSatisfaction:${getClientIp(ctx.req)}`, { maxRequests: 30, windowMs: 60 * 1000 });
      const consultation = await getConsultationRequestByPortalToken(input.portalToken);
      if (!consultation) {
        throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없거나 만료되었습니다." });
      }
      return getSatisfactionByConsultation(String(consultation.id));
    }),

  getSatisfactionByConsultationId: agentProcedure
    .input(z.object({ consultationId: z.string() }))
    .query(async ({ input, ctx }) => {
      await assertLeadAccessById(input.consultationId, ctx.user);
      return getSatisfactionByConsultation(input.consultationId);
    }),
});
