import { z } from "zod";
import { randomBytes, createHash } from "crypto";
import { publicProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import {
  createConsultationActivity,
  getConsultationRequestByPortalToken,
  touchConsultationPortal,
  updateConsultationRequest,
} from "../db.js";
import { recordPortalEvent } from "../db/portalEvents.js";
import { assertRateLimit } from "../rateLimit.js";
import { isTest } from "../_core/env.js";

/**
 * 🔒 고객 전용 포털 라우터 (조회 및 일정 변경)
 * 200-Line Single Responsibility Principle Compliant.
 */
export const consultationPortalRouter = router({
  get: publicProcedure.input(z.object({ token: z.string().min(24).max(48) })).query(async ({ input, ctx }) => {
    const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
    await assertRateLimit(`portal-view:${ip}`, { maxRequests: 30, windowMs: 60 * 1000 });
    const request = await getConsultationRequestByPortalToken(input.token);
    if (!request) throw new Error("유효하지 않거나 만료된 고객 포털 링크입니다.");
    await touchConsultationPortal(request.id);
    await recordPortalEvent(request.id, "view_portal", ip);
    return {
      id: request.id,
      name: request.name,
      leadStage: request.leadStage,
      status: request.status,
      preferredAt: request.preferredAt,
      planJson: request.planJson,
      preferredChannel: request.preferredChannel,
      quoteSnapshot: (request as any).quoteSnapshot || null,
    };
  }),
  recordEvent: publicProcedure
    .input(
      z.object({
        token: z.string().optional(),
        consultationId: z.string().optional(),
        eventType: z.enum(["view_portal", "view_quote", "view_appointment", "quote_accepted"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      let reqId = input.consultationId;
      if (!reqId && input.token) {
        const request = await getConsultationRequestByPortalToken(input.token);
        if (request) reqId = request.id;
      }
      if (reqId) {
        await recordPortalEvent(reqId, input.eventType, ip);
      }
      return { success: true };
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

  reissueLink: publicProcedure
    .input(z.object({ phone: z.string().min(8).max(20) }))
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      const normPhone = input.phone.replace(/[^0-9]/g, "");
      const phoneHash = createHash("sha256").update(normPhone).digest("hex").slice(0, 16);
      if (!isTest()) {
        await assertRateLimit(`reissue-ip:${ip}`, { maxRequests: 3, windowMs: 60 * 60 * 1000 });
        await assertRateLimit(`reissue-ph:${phoneHash}`, { maxRequests: 3, windowMs: 60 * 60 * 1000 });
      }

      try {
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const snap = await firestore
          .collection("consultationRequests")
          .where("phone", "==", normPhone)
          .get();
        if (!snap.empty) {
          const docs = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as any) }))
            .filter((d) => {
              const ca = d.createdAt?.toDate ? d.createdAt.toDate() : new Date(d.createdAt || 0);
              return ca >= thirtyDaysAgo;
            })
            .sort((a, b) => {
              const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
              const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
              return tb - ta;
            });
          if (docs.length > 0) {
            const latest = docs[0];
            const newPortalToken = randomBytes(24).toString("base64url");
            const newExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
            await firestore.collection("consultationRequests").doc(latest.id).update({
              portalToken: newPortalToken,
              portalExpiresAt: newExpiresAt,
              portalReissuedAt: new Date(),
            });
            await createConsultationActivity({
              consultationId: latest.id,
              type: "stage_changed",
              channel: "internal",
              actorId: "system",
              body: "고객 포털 링크 재발급 요청 접수 (상담원 수동 전달 대기)",
            });
          }
        }
      } catch {
        // Prevent enumeration
      }

      return { ok: true };
    }),
});
