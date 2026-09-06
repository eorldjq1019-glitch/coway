import { randomBytes } from "crypto";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, router } from "../_core/trpc.js";
import { getSupabaseClient, isSupabaseConfigured } from "../_core/supabase.js";
import { captureServerError } from "../_core/monitoring.js";
import { recordSyncFailure } from "../db/syncFailures.js";
import { normalizePhone } from "../../shared/phone.js";
import {
  createConsultationActivity, createConsultationRequest, createOperatorNotification,
  getConsultationRequestById, listUsers, queueLeadAutomations, recordReferralUsage, validateReferralCode,
} from "../db.js";
import { assertRateLimit } from "../rateLimit.js";
import { rateGuard } from "../db/rateGuard.js";
import { firestore } from "../_core/firestore.js";
import { consultationPortalRouter } from "./consultationPortal.js";
import { autoAssignLead, checkDuplicateLead } from "../db/autoAssign.js";

export const QuoteSnapshotSchema = z.object({
  rulesVersion: z.number().int().positive().optional(), priceTableVersion: z.number().int().positive().optional(),
  channel: z.enum(["general", "special"]).default("general"), specialCode: z.string().optional(),
  monthlyFee: z.number().int().nonnegative().optional(), monthlyAfterCard: z.number().int().nonnegative().optional(),
  bundleRule: z.enum(["none", "bundle", "simultaneous"]).optional(), totalPayable: z.number().int().nonnegative().optional(),
  ownershipTransferMonth: z.number().int().positive().optional(), validUntil: z.string().optional(),
  items: z.array(z.record(z.string(), z.unknown())).optional(), summary: z.record(z.string(), z.unknown()).optional(),
});

async function handleFailure(stage: string, consultationId: string, err: unknown) {
  captureServerError(err, { stage, consultationId });
  await recordSyncFailure({ stage, consultationId, message: err instanceof Error ? err.message : String(err) }).catch((e) => {
    captureServerError(e, { stage: "consultations.recordSyncFailure" });
  });
}

export async function createConsultationCore(input: any) {
  if (input.website && input.website.trim().length > 0) {
    return { id: "consultation-ok", portalToken: "ok", portalExpiresAt: new Date(Date.now() + 3600000) };
  }

  const preferredAt = input.preferredAt ? new Date(input.preferredAt) : new Date(Date.now() + 24 * 3600000);
  if (input.status !== "agent_pending_confirmation" && preferredAt.getTime() <= Date.now()) {
    throw new Error("상담 희망 시간은 현재 이후여야 합니다.");
  }
  const now = new Date();
  const portalToken = randomBytes(24).toString("base64url");
  const portalExpiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const confirmationToken = input.confirmationToken || randomBytes(24).toString("base64url");

  let finalSnapshot = input.quoteSnapshot;
  let finalSpecialCode = input.specialCode;
  if (input.specialCode) {
    try {
      const spDoc = await firestore.collection("special_codes").doc(input.specialCode).get();
      const spData = spDoc.exists ? (spDoc.data() as any) : null;
      const isSpValid = Boolean(spData?.active && (!spData.validTo || new Date(spData.validTo) >= now));
      if (!isSpValid) {
        if (finalSnapshot) finalSnapshot = { ...finalSnapshot, channel: "general", specialCode: undefined };
        finalSpecialCode = undefined;
      }
    } catch {
      if (finalSnapshot) finalSnapshot = { ...finalSnapshot, channel: "general", specialCode: undefined };
      finalSpecialCode = undefined;
    }
  }

  const dup = await checkDuplicateLead(input.phone, now);
  if (dup.isDuplicate && dup.docId) {
    return { id: dup.docId, isDuplicate: true } as any;
  }

  const guardResult = await rateGuard.checkPhoneRateGuard(input.phone, now.getTime());
  if (!guardResult.allowed) {
    throw new Error("너무 자주 신청하셨습니다. 10분 후 다시 시도해 주세요.");
  }

  let id: string;
  const initialStatus = input.status === "agent_pending_confirmation"
    ? "agent_pending_confirmation"
    : input.status === "remote-request" ? "remote-request" : "new";
  let finalChannel = input.preferredChannel || "phone";
  if (input.contactPreference?.mode === "no-call") {
    const nonPhone = input.contactPreference.channels?.find((c: any) => c !== "phone") || "sms";
    finalChannel = nonPhone as any;
  }
  try {
    id = await createConsultationRequest({
      idempotencyKey: input.idempotencyKey, name: input.name, phone: input.phone,
      email: input.email?.trim().toLowerCase() ?? null, preferredAt, timezone: input.timezone || "Asia/Seoul",
      planJson: input.planJson || { productIds: [], monthlyTotal: 0 }, quoteSnapshot: finalSnapshot, specialCode: finalSpecialCode,
      sourceToken: input.sourceToken ?? null, source: input.source ?? null,
      portalToken, portalExpiresAt, confirmationToken, consentAt: now, status: initialStatus, leadStage: initialStatus,
      reapplyCount: 1, priority: "normal", preferredChannel: finalChannel,
      contactPreference: input.contactPreference,
      marketingConsentAt: input.marketingConsent ? now : null, nightConsentAt: input.nightConsent ? now : null, origin: input.origin || (input.source === "agent" ? "agent" : "home_tour"),
      contractReadiness: "consultation", slaDueAt: new Date(now.getTime() + 4 * 60 * 60 * 1000),
      agent: input.agent ?? null,
    } as any);
  } catch (err: any) {
    const isAlreadyExists =
      err?.code === 6 ||
      (typeof err?.message === "string" && /already exists|ALREADY_EXISTS/i.test(err.message));
    if (isAlreadyExists) {
      const existing = await getConsultationRequestById(input.idempotencyKey);
      if (existing) {
        return { id: existing.id, portalToken: existing.portalToken ?? "", portalExpiresAt: existing.portalExpiresAt ?? null, confirmationToken: (existing as any).confirmationToken || "" };
      }
    }
    throw err;
  }

  try { await createConsultationActivity({ consultationId: id, type: "created", channel: "internal", body: input.source === "agent" ? "AI 에이전트에서 상담 신청이 접수되었습니다." : "홈 투어에서 상담 신청이 접수되었습니다.", metadataJson: { preferredChannel: input.preferredChannel, marketingConsent: input.marketingConsent, source: input.source } }); } catch (e) { await handleFailure("activity", id, e); }
  try { await autoAssignLead({ consultationId: id, customerName: input.name }); } catch (e) { await handleFailure("autoAssign", id, e); }
  try { await queueLeadAutomations(id); } catch (e) { await handleFailure("leadAutomations", id, e); }

  try {
    const users = await listUsers();
    const ops = (Array.isArray(users) ? users : []).filter((u) => u.role === "agent" || u.role === "manager");
    await Promise.all(ops.map((op) =>
      Promise.resolve(createOperatorNotification({ recipientId: op.openId, type: "new_consultation", title: "새 상담 신청", message: `${input.name}님이 상담을 신청했습니다.`, entityType: "consultation", entityId: String(id) }))
        .catch((e) => captureServerError(e, { stage: "consultations.notifyOp", opId: op.openId }))
    ));
  } catch (e) { await handleFailure("operatorNotify", id, e); }

  if (input.referralCode) {
    try {
      const v = await validateReferralCode(input.referralCode);
      if (v?.valid) await recordReferralUsage({ referralCode: input.referralCode, consultationId: id, customerName: input.name, monthlyTotal: input.planJson?.monthlyTotal || 0, productIds: input.planJson?.productIds || [] });
    } catch (e) { await handleFailure("referral", id, e); }
  }

  if (isSupabaseConfigured()) {
    try {
      const sb = getSupabaseClient();
      await sb.from("consultation_leads").insert({ id: String(id), name: input.name, phone: input.phone, email: input.email ?? null, preferred_at: preferredAt.toISOString(), monthly_total: input.planJson?.monthlyTotal || 0, term: input.planJson?.term ?? "5년", product_count: input.planJson?.productIds?.length || 0, channel: input.preferredChannel || "phone", created_at: now.toISOString() });
    } catch (e) { await handleFailure("supabaseSync", id, e); }
  }

  return { id, portalToken, portalExpiresAt, confirmationToken };
}

const LeadInputSchema = z.object({
  action: z.literal("create").optional(),
  idempotencyKey: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  phone: z.string().transform((v, ctx) => normalizePhone(v) || (ctx.addIssue({ code: "custom", message: "invalid phone" }), z.NEVER)),
  email: z.string().email().max(320).optional(),
  preferredAt: z.string().datetime(),
  timezone: z.string().max(64).default("Asia/Seoul"),
  planJson: z.object({ productIds: z.array(z.string().max(96)).max(30), monthlyTotal: z.number().int().nonnegative(), term: z.string().max(16).optional(), budget: z.string().max(24).optional(), items: z.array(z.object({ productId: z.string(), variantId: z.string().optional(), term: z.number().optional(), careType: z.enum(["visit", "self"]).optional() })).optional(), installCheck: z.record(z.string(), z.unknown()).optional() }),
  quoteSnapshot: QuoteSnapshotSchema.optional(),
  specialCode: z.string().trim().max(32).optional(),
  referralCode: z.string().trim().max(32).optional(),
  sourceToken: z.string().max(64).optional(),
  source: z.record(z.string(), z.unknown()).optional(),
  preferredChannel: z.enum(["kakao", "sms", "email", "phone"]).default("phone"),
  contactPreference: z.object({ mode: z.enum(["call", "no-call"]).default("call"), channels: z.array(z.enum(["sms", "kakao", "email", "portal", "phone"])).default(["sms"]), window: z.object({ days: z.array(z.string()).optional(), from: z.string().optional(), to: z.string().optional() }).optional(), note: z.string().max(120).optional() }).optional(),
  status: z.enum(["new", "remote-request"]).default("new"),
  marketingConsent: z.boolean().default(false),
  nightConsent: z.boolean().default(false),
  consent: z.literal(true),
  website: z.string().optional(),
});

const ResendInputSchema = z.object({
  action: z.literal("resendSms"),
  phone: z.string().transform((v, ctx) => normalizePhone(v) || (ctx.addIssue({ code: "custom", message: "invalid phone" }), z.NEVER)),
  consultationId: z.string().optional(),
});

export const consultationsRouter = router({
  create: publicProcedure
    .input(z.union([ResendInputSchema, LeadInputSchema]))
    .mutation(async ({ input, ctx }): Promise<{ id: string; isDuplicate?: boolean; portalToken?: any; portalExpiresAt?: any; confirmationToken?: any; success?: boolean }> => {
      if ("action" in input && input.action === "resendSms") {
        const phone = input.phone;
        try { await assertRateLimit(`resend-sms:${phone}`, { maxRequests: 3, windowMs: 24 * 60 * 60 * 1000 }); }
        catch { throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "문자 재발송 한도(1일 3회)를 초과했습니다." }); }
        let docId = input.consultationId || "";
        if (!docId) {
          const snap = await firestore.collection("consultationRequests").where("phone", "==", phone).limit(1).get();
          if (snap.empty) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
          docId = snap.docs[0].id;
        }
        try { await queueLeadAutomations(docId); } catch (e) { captureServerError(e, { stage: "consultations.resendSms", docId }); }
        try { await createConsultationActivity({ consultationId: docId, type: "reminder", channel: "sms", body: "기존 안내 문자 재발송 요청" }); } catch (e) { captureServerError(e, { stage: "consultations.resendSms.activity", docId }); }
        return { id: docId, isDuplicate: true, success: true };
      }
      const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`consultation:${ip}`, { maxRequests: 5, windowMs: 15 * 60 * 1000 });
      return createConsultationCore(input as any);
    }),
  portal: consultationPortalRouter,
});
