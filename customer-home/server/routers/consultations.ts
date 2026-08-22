import { randomBytes } from "crypto";
import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc.js";
import {
  createConsultationActivity,
  createConsultationRequest,
  createOperatorNotification,
  getConsultationRequestByIdempotencyKey,
  getConsultationRequestByPortalToken,
  listUsers,
  queueLeadAutomations,
  recordReferralUsage,
  touchConsultationPortal,
  updateConsultationRequest,
  validateReferralCode,
} from "../db.js";
import { assertRateLimit } from "../rateLimit.js";

export const consultationsRouter = router({
  create: publicProcedure
    .input(
      z.object({
        idempotencyKey: z.string().uuid().optional(),
        name: z.string().trim().min(1).max(120),
        phone: z.string().trim().min(7).max(40),
        email: z.string().email().max(320).optional(),
        preferredAt: z.string().datetime(),
        timezone: z.string().max(64).default("Asia/Seoul"),
        planJson: z.object({
          productIds: z.array(z.string().max(96)).max(30),
          monthlyTotal: z.number().int().nonnegative(),
          term: z.string().max(16).optional(),
          budget: z.string().max(24).optional(),
        }),
        referralCode: z.string().trim().max(32).optional(),
        sourceToken: z.string().max(32).optional(),
        preferredChannel: z.enum(["kakao", "sms", "email", "phone"]).default("phone"),
        marketingConsent: z.boolean().default(false),
        consent: z.literal(true),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`consultation:${ip}`, { maxRequests: 5, windowMs: 15 * 60 * 1000 });

      if (input.idempotencyKey) {
        const existing = await getConsultationRequestByIdempotencyKey(input.idempotencyKey);
        if (existing) {
          return {
            id: existing.id,
            portalToken: existing.portalToken ?? "",
            portalExpiresAt: existing.portalExpiresAt ?? null,
          };
        }
      }

      const cleanedPhone = input.phone.replace(/[^0-9+\-]/g, "");
      if (cleanedPhone.length < 7) throw new Error("올바른 전화번호를 입력해 주세요.");
      const preferredAt = new Date(input.preferredAt);
      if (preferredAt.getTime() <= Date.now()) throw new Error("상담 희망 시간은 현재 이후여야 합니다.");
      const now = new Date();
      const portalToken = randomBytes(24).toString("base64url");
      const id = await createConsultationRequest({
        idempotencyKey: input.idempotencyKey ?? null,
        name: input.name,
        phone: cleanedPhone,
        email: input.email?.trim().toLowerCase() ?? null,
        preferredAt,
        timezone: input.timezone,
        planJson: input.planJson,
        sourceToken: input.sourceToken ?? null,
        portalToken,
        portalExpiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        consentAt: now,
        status: "new",
        leadStage: "new",
        priority: "normal",
        preferredChannel: input.preferredChannel,
        marketingConsentAt: input.marketingConsent ? now : null,
        origin: "home_tour",
        contractReadiness: "consultation",
        slaDueAt: new Date(now.getTime() + 4 * 60 * 60 * 1000),
      });
      await createConsultationActivity({
        consultationId: id,
        type: "created",
        channel: "internal",
        body: "홈 투어에서 상담 신청이 접수되었습니다.",
        metadataJson: { preferredChannel: input.preferredChannel, marketingConsent: input.marketingConsent },
      });

      try {
        await queueLeadAutomations(id);
      } catch {
        // Silently ignore so consultation creation is not blocked
      }

      try {
        const users = await listUsers();
        const userList = Array.isArray(users) ? users : [];
        const operators = userList.filter((u) => u.role === "agent" || u.role === "manager" || u.role === "super_admin");
        await Promise.all(
          operators.map((op) =>
            createOperatorNotification({
              recipientId: op.openId,
              type: "new_consultation",
              title: "새 상담 신청",
              message: `${input.name}님이 상담을 신청했습니다.`,
              entityType: "consultation",
              entityId: String(id),
            })
          )
        );
      } catch {
        // Silently ignore so consultation creation is not blocked
      }

      if (input.referralCode) {
        try {
          const validation = await validateReferralCode(input.referralCode);
          if (validation.valid) {
            await recordReferralUsage({
              referralCode: input.referralCode,
              consultationId: id,
              customerName: input.name,
              monthlyTotal: input.planJson.monthlyTotal,
              productIds: input.planJson.productIds,
            });
          }
        } catch {
          // If referral tracking fails, silently ignore so consultation creation is not blocked
        }
      }

      return { id, portalToken, portalExpiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) };
    }),
  portal: router({
    get: publicProcedure.input(z.object({ token: z.string().min(24).max(48) })).query(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`portal-view:${ip}`, { maxRequests: 30, windowMs: 60 * 1000 });
      const request = await getConsultationRequestByPortalToken(input.token);
      if (!request) throw new Error("유효하지 않거나 만료된 고객 포털 링크입니다.");
      await touchConsultationPortal(request.id);
      return {
        id: request.id,
        name: request.name,
        leadStage: request.leadStage,
        status: request.status,
        preferredAt: request.preferredAt,
        planJson: request.planJson,
        preferredChannel: request.preferredChannel,
      };
    }),
    reschedule: publicProcedure
      .input(
        z.object({
          token: z.string().min(24).max(48),
          preferredAt: z.string().datetime(),
          timezone: z.string().max(64).default("Asia/Seoul"),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
        await assertRateLimit(`portal-reschedule:${ip}`, { maxRequests: 10, windowMs: 15 * 60 * 1000 });
        const request = await getConsultationRequestByPortalToken(input.token);
        if (!request) throw new Error("유효하지 않거나 만료된 고객 포털 링크입니다.");
        const preferredAt = new Date(input.preferredAt);
        if (preferredAt.getTime() <= Date.now()) throw new Error("상담 희망 시간은 현재 이후여야 합니다.");
        await updateConsultationRequest(request.id, {
          preferredAt,
          timezone: input.timezone,
          status: "scheduled",
          leadStage: "consulting",
          nextActionAt: preferredAt,
        });
        await createConsultationActivity({
          consultationId: request.id,
          type: "contact_attempt",
          channel: "internal",
          body: "고객 포털에서 상담 시간을 변경했습니다.",
          metadataJson: { preferredAt },
        });
        return { success: true };
      }),
  }),
});
