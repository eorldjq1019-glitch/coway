import { randomBytes } from "crypto";
import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc.js";
import { getSupabaseClient, isSupabaseConfigured } from "../_core/supabase.js";
import { captureServerError } from "../_core/monitoring.js";
import { recordSyncFailure } from "../db/syncFailures.js";
import { normalizePhone } from "../../shared/phone.js";
import {
  createConsultationActivity,
  createConsultationRequest,
  createOperatorNotification,
  getConsultationRequestById,
  listUsers,
  queueLeadAutomations,
  recordReferralUsage,
} from "../db.js";
import { assertRateLimit } from "../rateLimit.js";
import { consultationPortalRouter } from "./consultationPortal.js";

function isProd(): boolean {
  return process.env.NODE_ENV === "production";
}

async function handleFailure(stage: string, consultationId: string, err: unknown) {
  captureServerError(err, { stage, consultationId });
  await recordSyncFailure({
    stage,
    consultationId,
    message: err instanceof Error ? err.message : String(err),
  });
}

export const consultationsRouter = router({
  create: publicProcedure
    .input(
      z.object({
        idempotencyKey: z.string().uuid(),
        name: z.string().trim().min(1).max(120),
        phone: z.string().transform((v, ctx) => {
          const n = normalizePhone(v);
          if (!n) {
            ctx.addIssue({ code: "custom", message: "invalid phone" });
            return z.NEVER;
          }
          return n;
        }),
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
        sourceToken: z.string().max(64).optional(),
        preferredChannel: z.enum(["kakao", "sms", "email", "phone"]).default("phone"),
        marketingConsent: z.boolean().default(false),
        consent: z.literal(true),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`consultation:${ip}`, { maxRequests: 5, windowMs: 15 * 60 * 1000 });

      const preferredAt = new Date(input.preferredAt);
      if (preferredAt.getTime() <= Date.now()) throw new Error("상담 희망 시간은 현재 이후여야 합니다.");
      const now = new Date();
      const portalToken = randomBytes(24).toString("base64url");
      const portalExpiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

      let id: string;
      try {
        id = await createConsultationRequest({
          idempotencyKey: input.idempotencyKey,
          name: input.name,
          phone: input.phone,
          email: input.email?.trim().toLowerCase() ?? null,
          preferredAt,
          timezone: input.timezone,
          planJson: input.planJson,
          sourceToken: input.sourceToken ?? null,
          portalToken,
          portalExpiresAt,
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
      } catch (err: any) {
        const isAlreadyExists =
          err?.code === 6 ||
          (typeof err?.message === "string" && /already exists|ALREADY_EXISTS/i.test(err.message));
        if (isAlreadyExists) {
          const existing = await getConsultationRequestById(input.idempotencyKey);
          if (existing) {
            return {
              id: existing.id,
              portalToken: existing.portalToken ?? "",
              portalExpiresAt: existing.portalExpiresAt ?? null,
            };
          }
        }
        throw err;
      }

      await createConsultationActivity({
        consultationId: id,
        type: "created",
        channel: "internal",
        body: "홈 투어에서 상담 신청이 접수되었습니다.",
        metadataJson: { preferredChannel: input.preferredChannel, marketingConsent: input.marketingConsent },
      });

      try {
        await queueLeadAutomations(id);
      } catch (e) {
        await handleFailure("leadAutomations", id, e);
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
      } catch (e) {
        await handleFailure("operatorNotify", id, e);
      }

      if (input.referralCode) {
        try {
          const { validateReferralCode } = await import("../db.js");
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
        } catch (e) {
          await handleFailure("referral", id, e);
        }
      }

      // Supabase Analytics / CRM Dual Sync
      if (!isSupabaseConfigured()) {
        if (isProd()) {
          await handleFailure("supabaseSync", id, new Error("not configured"));
        }
      } else {
        try {
          const sb = getSupabaseClient();
          const result = await sb.from("consultation_leads").insert({
            id: String(id),
            name: input.name,
            phone: input.phone,
            email: input.email ?? null,
            preferred_at: preferredAt.toISOString(),
            monthly_total: input.planJson.monthlyTotal,
            term: input.planJson.term ?? "5년",
            product_count: input.planJson.productIds.length,
            channel: input.preferredChannel,
            created_at: now.toISOString(),
          });
          if (result.error) throw result.error;
        } catch (e) {
          await handleFailure("supabaseSync", id, e);
        }
      }

      return { id, portalToken, portalExpiresAt };
    }),
  portal: consultationPortalRouter,
});
