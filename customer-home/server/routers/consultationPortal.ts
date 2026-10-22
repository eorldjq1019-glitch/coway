import { z } from "zod";
import { randomBytes, createHash } from "crypto";
import { TRPCError } from "@trpc/server";
import { publicProcedure, agentProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js"; import { FieldValue } from "firebase-admin/firestore";
import { createConsultationActivity, getConsultationRequestByPortalToken, touchConsultationPortal, updateConsultationRequest } from "../db.js";
import { isPartnerApplication, isHiddenFromCustomerLeads } from "../leadSourceMatch.js";
import { recordPortalEvent } from "../db/portalEvents.js";
import { assertRateLimit } from "../rateLimit.js";
import { ENV } from "../_core/env.js";
import { CANCEL_REASONS } from "../../shared/cancelReasons.js";
import { assertLeadAccessById } from "../leadAccessHelpers.js";
import { canStatusTransition } from "../../shared/consultationTransitions.js";
import { computePhoneHash, decryptLeadField } from "../db/leadCrypto.js";
import { sealLeadToken, openLeadToken } from "../db/leadTokenSeal.js";
import { hashLeadToken } from "../../shared/tokenHash.js";
import { captureServerError } from "../_core/monitoring.js";

const portalCustomerProcedure = publicProcedure;

export const consultationPortalRouter = router({
  get: publicProcedure.input(z.object({ token: z.string().min(24).max(48) })).query(async ({ input, ctx }) => {
    const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
    await assertRateLimit(`portal-view:${ip}`, { maxRequests: 30, windowMs: 60 * 1000 });
    const request = await getConsultationRequestByPortalToken(input.token);
    if (!request) {
      throw new TRPCError({ code: "NOT_FOUND", message: "portal.notFound" });
    }
    if (request.portalExpiresAt && new Date(request.portalExpiresAt).getTime() < Date.now()) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "portal.expired" });
    }
    await touchConsultationPortal(request.id);
    await recordPortalEvent(request.id, "view_portal", ip);
    return {
      id: request.id,
      name: decryptLeadField(request.name, false),
      leadStage: request.leadStage,
      status: request.status,
      preferredAt: request.preferredAt,
      planJson: request.planJson,
      preferredChannel: request.preferredChannel,
      quoteSnapshot: (request as any).quoteSnapshot || null,
    };
  }),

  recordEvent: publicProcedure
    .input(z.object({ token: z.string().min(24).max(48), eventType: z.enum(["view_portal", "view_quote", "view_appointment", "quote_accepted"]) }))
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`portal-event:${ip}`, { maxRequests: 60, windowMs: 60 * 1000 });
      const request = await getConsultationRequestByPortalToken(input.token);
      if (!request) throw new TRPCError({ code: "NOT_FOUND", message: "portal.notFound" });
      await recordPortalEvent(request.id, input.eventType, ip);
      return { success: true };
    }),

  reschedule: publicProcedure
    .input(z.object({ token: z.string().min(24).max(48), preferredAt: z.string().datetime(), timezone: z.string().max(64).default("Asia/Seoul") }))
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`portal-reschedule:${ip}`, { maxRequests: 10, windowMs: 15 * 60 * 1000 });
      const request = await getConsultationRequestByPortalToken(input.token);
      if (!request) throw new TRPCError({ code: "NOT_FOUND", message: "portal.notFound" });
      const preferredAt = new Date(input.preferredAt);
      if (preferredAt.getTime() <= Date.now()) throw new TRPCError({ code: "BAD_REQUEST", message: "상담 희망 시간은 현재 이후여야 합니다." });

      // 항목3: runTransaction 안에서 상태 검사 + 쓰기
      const docRef = firestore.collection("consultationRequests").doc(request.id);
      await firestore.runTransaction(async (tx) => {
        const cur = await tx.get(docRef);
        if (!cur.exists) throw new TRPCError({ code: "NOT_FOUND", message: "portal.notFound" });
        const curData = cur.data();
        const curStatus = curData?.status || "new";
        const curStage = curData?.leadStage;
        if (!canStatusTransition(curStatus, "scheduled") || curStatus === "cancelled" || curStatus === "completed" || curStage === "lost") {
          throw new TRPCError({ code: "CONFLICT", message: "이미 취소되거나 완료된 상담은 일정을 변경할 수 없습니다." });
        }
        tx.update(docRef, {
          preferredAt,
          timezone: input.timezone,
          status: "scheduled",
          nextActionAt: preferredAt,
          updatedAt: new Date(), "planJson.preferredTimeUnset": FieldValue.delete(),
        });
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
      await assertRateLimit(`reissue-ip:${ip}`, { maxRequests: 3, windowMs: 60 * 60 * 1000 });
      await assertRateLimit(`reissue-ph:${phoneHash}`, { maxRequests: 3, windowMs: 60 * 60 * 1000 });

      try {
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const computedHash = computePhoneHash(normPhone);
        let snap = await firestore.collection("consultationRequests").where("phoneHash", "==", computedHash).limit(20).get();
        if (snap.empty) {
          snap = await firestore.collection("consultationRequests").where("phone", "==", normPhone).limit(20).get();
        }
        if (!snap.empty) {
          const rawDocs = snap.docs
            .map((d: any) => ({ id: d.id, ...(d.data() as any) }))
            .filter((d: any) => {
              const ca = d.createdAt?.toDate ? d.createdAt.toDate() : new Date(d.createdAt || 0);
              return ca >= thirtyDaysAgo;
            })
            .sort((a: any, b: any) => {
              const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
              const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
              return tb - ta;
            });
          if (rawDocs.length > 0 && isPartnerApplication(rawDocs[0])) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "세컨드잡 지원서는 고객 상담 링크를 만들 수 없습니다" });
          }
          const docs = rawDocs.filter((d: any) => !isHiddenFromCustomerLeads(d));
          if (docs.length > 0) {
            const latest = docs[0];
            const rawToken = randomBytes(24).toString("base64url");
            const newPortalToken = sealLeadToken(rawToken);
            const newPortalTokenHash = hashLeadToken(rawToken);
            // 기존 토큰은 유지하고 새 토큰만 예약 (즉시 무효화 금지)
            await firestore.collection("consultationRequests").doc(latest.id).update({ newPortalToken, newPortalTokenHash, reissueRequestedAt: new Date(), updatedAt: new Date() });
            await createConsultationActivity({
              consultationId: latest.id, type: "stage_changed", channel: "internal", actorId: "system",
              body: "고객 포털 링크 재발급 요청 접수 (상담원 수동 전달 대기)",
            });
          }
        }
      } catch (e) {
        if (e instanceof TRPCError) throw e;
        // Prevent enumeration
      }

      return { ok: true };
    }),

  requestCancel: portalCustomerProcedure.input(z.object({ token: z.string().min(24).max(48), reason: z.custom<string>((val) => z.enum(CANCEL_REASONS).safeParse(val).success, { message: "유효하지 않은 취소 사유입니다." }), reasonDetail: z.string().max(100).optional() })).mutation(async ({ input, ctx }) => {
    const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
    try { await assertRateLimit(`portal-action:${ip}`, { maxRequests: 20, windowMs: 60 * 60 * 1000 }); } catch { throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." }); }
    const { requestConsultationCancel } = await import("../db/consultations.js");
    return await requestConsultationCancel(input.token, input.reason, input.reasonDetail, ip);
  }),

  requestDeletion: portalCustomerProcedure.input(z.object({ token: z.string().min(24).max(48), reason: z.string().max(100).optional() })).mutation(async ({ input, ctx }) => {
    const ip = (ctx.req.ip || "unknown").split(",")[0].trim();
    try { await assertRateLimit(`portal-action:${ip}`, { maxRequests: 20, windowMs: 60 * 60 * 1000 }); } catch { throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." }); }
    const { requestConsultationDeletion } = await import("../db/consultations.js");
    return await requestConsultationDeletion(input.token, input.reason, ip);
  }),

  getReissueStatus: agentProcedure.input(z.object({ consultationId: z.string().min(1) })).query(async ({ input, ctx }) => {
    const data = (await assertLeadAccessById(input.consultationId, ctx.user)) as any;
    let rawNew: string | null = null;
    if (data.newPortalToken && typeof data.newPortalToken === "string" && data.newPortalToken.startsWith("enc:v1:")) {
      try {
        const raw = openLeadToken(data.newPortalToken);
        if (data.newPortalTokenHash && hashLeadToken(raw) === data.newPortalTokenHash) rawNew = raw;
      } catch (e) { captureServerError(e, { stage: "consultationPortal.getReissueStatus" }); }
    }
    return {
      hasReissueRequest: Boolean(data.newPortalToken && data.reissueRequestedAt), newPortalToken: rawNew,
      reissueRequestedAt: data.reissueRequestedAt?.toDate ? data.reissueRequestedAt.toDate() : data.reissueRequestedAt || null,
    };
  }),

  confirmReissue: agentProcedure.input(z.object({ consultationId: z.string().min(1) })).mutation(async ({ input, ctx }) => {
    const data = (await assertLeadAccessById(input.consultationId, ctx.user)) as any;
    if (!data.newPortalToken) throw new TRPCError({ code: "BAD_REQUEST", message: "재발급 대기 중인 새 토큰이 없습니다." });
    let raw: string | null = null;
    if (typeof data.newPortalToken === "string" && data.newPortalToken.startsWith("enc:v1:")) {
      try {
        const opened = openLeadToken(data.newPortalToken);
        if (data.newPortalTokenHash && hashLeadToken(opened) === data.newPortalTokenHash) raw = opened;
      } catch (e) { captureServerError(e, { stage: "consultationPortal.confirmReissue" }); }
    }
    if (!raw) throw new TRPCError({ code: "BAD_REQUEST", message: "재발급 요청을 다시 받아 주세요" });
    const newExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await firestore.collection("consultationRequests").doc(input.consultationId).update({
      portalToken: sealLeadToken(raw), portalTokenHash: hashLeadToken(raw), portalExpiresAt: newExpiresAt,
      portalReissuedAt: new Date(), newPortalToken: null, newPortalTokenHash: null, reissueRequestedAt: null,
    });
    await createConsultationActivity({ consultationId: input.consultationId, type: "stage_changed", channel: "internal", actorId: ctx.user?.openId ?? "agent", body: "상담원이 새 포털 링크를 확인 및 복사했습니다. (이전 링크 무효화 완료)" });
    return { success: true, portalToken: raw };
  }),
});
