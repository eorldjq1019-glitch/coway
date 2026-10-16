import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, router } from "../_core/trpc.js";
import { getSupabaseClient, isSupabaseConfigured } from "../_core/supabase.js"; import { captureServerError } from "../_core/monitoring.js";
import { recordSyncFailure } from "../db/syncFailures.js";
import { normalizePhone } from "../../shared/phone.js";
import { createHash } from "node:crypto";
import { createConsultationActivity, createConsultationRequest, createOperatorNotification, getConsultationRequestById, listUsers, queueLeadAutomations, recordReferralUsage, validateReferralCode } from "../db.js";
import { assertRateLimit } from "../rateLimit.js"; import { firestore } from "../_core/firestore.js"; import { withDegradedIntake } from "../db/degradedLeads.js";
import { autoAssignLead, createConsultationAtomic } from "../db/autoAssign.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js"; import { getEffectiveLegalDoc } from "../db/legalDocs.js";
import { computePhoneHash, decryptLeadField, maskDisplayName } from "../db/leadCrypto.js";
import { openLeadToken } from "../db/leadTokenSeal.js"; import { hashLeadToken } from "../../shared/tokenHash.js";
import { maskPhoneNumber, maskEmail } from "../../shared/pii.js"; import { hashIp } from "../db/partnerCompliance.js"; import { onDuplicateConsultation, onReferralConsultation } from "../db/referralGuards.js";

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
    throw new Error("상담 희망 일시는 현재 시점 이후여야 합니다.");
  }
  const now = new Date();

  let finalSnapshot = input.quoteSnapshot;
  let finalSpecialCode = input.specialCode;
  if (input.specialCode) {
    try {
      const spDoc = await firestore.collection("special_codes").doc(input.specialCode).get();
      const spData = spDoc.exists ? (spDoc.data() as any) : null;
      const isSpValid = Boolean(spData?.active && (!spData.validTo || new Date(spData.validTo) >= now));
      if (!isSpValid) {
        if (finalSnapshot) { const { specialCode: _drop, ...rest } = finalSnapshot; finalSnapshot = { ...rest, channel: "general" }; }
        finalSpecialCode = undefined;
      }
    } catch {
      if (finalSnapshot) { const { specialCode: _drop, ...rest } = finalSnapshot; finalSnapshot = { ...rest, channel: "general" }; }
      finalSpecialCode = undefined;
    }
  }

  let id: string; let portalToken: string; let portalExpiresAt: Date; let confirmationToken: string;
  let consentVersion: string | null = null, consentTextHash: string | null = null;
  try {
    const doc = await getEffectiveLegalDoc("privacy_policy");
    if (doc?.version != null) consentVersion = String(doc.version);
    if (doc?.contentMd) consentTextHash = createHash("sha256").update(doc.contentMd).digest("hex");
  } catch (e) { console.warn("[consultations.create] Failed to read legal_docs/privacy_policy for consent version/hash:", e); }

  let effectiveReferralCode: string | undefined = undefined;
  let isReferralValid = false;
  if (input.referralCode) {
    try {
      const v = await validateReferralCode(input.referralCode);
      if (v?.valid) {
        isReferralValid = true;
        effectiveReferralCode = v.code ?? input.referralCode.trim();
      }
    } catch (e) { await handleFailure("referralValidate", input.idempotencyKey, e); }
  }

  try {
    const atomicResult = await createConsultationAtomic({
      ...input,
      ...(input.referralCode !== undefined ? { referralCode: effectiveReferralCode } : {}),
      preferredAt,
      quoteSnapshot: finalSnapshot,
      specialCode: finalSpecialCode,
      consentVersion,
      consentTextHash,
      now,
    });
    if (atomicResult.isDuplicate) await onDuplicateConsultation({ existingId: atomicResult.id, newCode: effectiveReferralCode ?? null });
    if (atomicResult.isDuplicate) return { id: atomicResult.id, isDuplicate: true } as any;
    id = atomicResult.id;
    portalToken = atomicResult.portalToken || "";
    portalExpiresAt = atomicResult.portalExpiresAt || new Date();
    confirmationToken = atomicResult.confirmationToken || "";
  } catch (err: any) {
    const isAlreadyExists = err?.code === 6 || (typeof err?.message === "string" && /already exists|ALREADY_EXISTS/i.test(err.message));
    if (isAlreadyExists) {
      const existing = await getConsultationRequestById(input.idempotencyKey);
      if (existing) {
        const normInput = normalizePhoneKr(input.phone);
        const normExisting = normalizePhoneKr(decryptLeadField(existing.phone));
        if (normInput && normInput === normExisting) {
          let rawPortal = "", rawConf = "";
          try { rawPortal = openLeadToken(existing.portalToken); } catch (e) { captureServerError(e, { stage: "consultations.openPortalToken" }); }
          try { rawConf = openLeadToken((existing as any).confirmationToken); } catch (e) { captureServerError(e, { stage: "consultations.openConfirmationToken" }); }
          const pOk = Boolean(existing.portalTokenHash && hashLeadToken(rawPortal) === existing.portalTokenHash);
          const cOk = Boolean((existing as any).confirmationTokenHash && hashLeadToken(rawConf) === (existing as any).confirmationTokenHash);
          return { id: existing.id, portalToken: pOk ? rawPortal : "", portalExpiresAt: existing.portalExpiresAt ?? null, confirmationToken: cOk ? rawConf : "" };
        }
        throw new TRPCError({ code: "CONFLICT", message: "멱등키 소유자 전화번호와 일치하지 않습니다." });
      }
    }
    throw err;
  }

  try {
    await createConsultationActivity({
      consultationId: id, type: "created", channel: "internal",
      body: input.source === "agent" ? "AI 에이전트에서 상담 신청이 접수되었습니다." : input.source === "partner_application" ? "파트너스 지원 상담 신청이 접수되었습니다." : "홈 투어에서 상담 신청이 접수되었습니다.",
      metadataJson: { preferredChannel: input.preferredChannel || "phone", marketingConsent: Boolean(input.marketingConsent), source: input.source || "home_tour" },
    });
  } catch (e) { console.warn("[consultations.createActivity error]", e); }

  try {
    const assignResult = await autoAssignLead({ consultationId: id, customerName: input.name });
    let resolvedBranchId: string | null = null;
    if (assignResult?.assigned && assignResult?.assigneeId) {
      const allUsers = await listUsers();
      resolvedBranchId = ((Array.isArray(allUsers) ? allUsers : []).find((u) => u.openId === assignResult.assigneeId) as any)?.branchId || null;
    }
    await firestore.collection("consultationRequests").doc(id).update({ branchId: resolvedBranchId, branchUnassigned: resolvedBranchId ? false : true });
  } catch (e) { await handleFailure("autoAssign", id, e); }
  try {
    await queueLeadAutomations(id);
  } catch (e) { await handleFailure("leadAutomations", id, e); }
  try {
    const users = await listUsers();
    const ops = (Array.isArray(users) ? users : []).filter((u) => u.role === "agent" || u.role === "manager");
    await Promise.all(ops.map((op) => Promise.resolve(createOperatorNotification({ recipientId: op.openId, type: "new_consultation", title: "새 상담 신청", message: `${maskDisplayName(input.name)}님이 상담을 신청했습니다.`, entityType: "consultation", entityId: String(id) })).catch((e) => captureServerError(e, { stage: "consultations.notifyOp", opId: op.openId }))));
  } catch (e) { await handleFailure("operatorNotify", id, e); }

  if (effectiveReferralCode && isReferralValid) {
    try {
      await recordReferralUsage({ referralCode: effectiveReferralCode, consultationId: id, customerName: input.name, monthlyTotal: input.planJson?.monthlyTotal || 0, productIds: input.planJson?.productIds || [] }); await onReferralConsultation({ code: effectiveReferralCode, ipHash: input.ipHash ?? null });
    } catch (e) { await handleFailure("referral", id, e); }
  }

  if (isSupabaseConfigured()) {
    try {
      const sb = getSupabaseClient();
      const { error: sbErr } = await sb.from("consultation_leads").insert({ id: String(id), name: maskDisplayName(input.name), phone: maskPhoneNumber(input.phone), email: input.email ? maskEmail(input.email) : null, preferred_at: preferredAt.toISOString(), monthly_total: input.planJson?.monthlyTotal || 0, term: input.planJson?.term ?? "5년", product_count: input.planJson?.productIds?.length || 0, channel: input.preferredChannel || "phone", created_at: now.toISOString() }); if (sbErr) throw sbErr;
    } catch (e) { await handleFailure("supabaseSync", id, e); }
  }

  return { id, portalToken, portalExpiresAt, confirmationToken };
}

const LeadInputSchema = z.object({
  action: z.literal("create").optional(), idempotencyKey: z.string().uuid(), name: z.string().trim().min(1).max(120),
  phone: z.string().transform((v, ctx) => normalizePhone(v) || (ctx.addIssue({ code: "custom", message: "invalid phone" }), z.NEVER)),
  email: z.string().email().max(320).optional(), preferredAt: z.string().datetime(), timezone: z.string().max(64).default("Asia/Seoul"),
  planJson: z.object({ productIds: z.array(z.string().max(96)).max(30), monthlyTotal: z.number().int().nonnegative(), unknownPriceCount: z.number().int().min(0).max(30).optional(), term: z.string().max(16).optional(), budget: z.string().max(24).optional(), items: z.array(z.object({ productId: z.string(), variantId: z.string().optional(), term: z.number().optional(), careType: z.enum(["visit", "self"]).optional() })).optional(), installCheck: z.record(z.string(), z.unknown()).optional(), interestCategories: z.array(z.string().regex(/^[a-z0-9-]{2,40}$/)).max(5).optional() }),
  quoteSnapshot: QuoteSnapshotSchema.optional(), specialCode: z.string().trim().max(32).optional(), referralCode: z.string().trim().max(32).optional(),
  sourceToken: z.string().max(64).optional(), source: z.record(z.string(), z.unknown()).optional(), preferredChannel: z.enum(["kakao", "sms", "email", "phone"]).default("phone"),
  contactPreference: z.object({ mode: z.enum(["call", "no-call"]).default("call"), channels: z.array(z.enum(["sms", "kakao", "email", "portal", "phone"])).default(["sms"]), window: z.object({ days: z.array(z.string()).optional(), from: z.string().optional(), to: z.string().optional() }).optional(), note: z.string().max(120).optional() }).optional(),
  status: z.enum(["new", "remote-request"]).default("new"), marketingConsent: z.boolean().default(false), nightConsent: z.boolean().default(false), consent: z.literal(true), website: z.string().optional(), intakeIntent: z.enum(["consult", "apply", "purchase"]).optional(),
});

const ResendInputSchema = z.object({
  action: z.literal("resendSms"),
  consultationId: z.string().min(1),
});

export const consultationsRouter = router({
  create: publicProcedure
    .input(z.union([ResendInputSchema, LeadInputSchema]))
    .mutation(async ({ input, ctx }): Promise<{ id: string; isDuplicate?: boolean; portalToken?: any; portalExpiresAt?: any; confirmationToken?: any; success?: boolean }> => {
      if ("action" in input && input.action === "resendSms") {
        const docId = input.consultationId;
        const snap = await firestore.collection("consultationRequests").doc(docId).get();
        if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
        const docPhone = snap.data()?.phone;
        const phone = normalizePhoneKr(decryptLeadField(docPhone));
        if (!phone) throw new TRPCError({ code: "BAD_REQUEST", message: "상담 정보에 유효한 연락처가 없습니다." });
        try { await assertRateLimit(`resend-sms:${computePhoneHash(phone)}`, { maxRequests: 3, windowMs: 24 * 60 * 60 * 1000 }); } catch { throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "문자 재발송 한도(1일 3회)를 초과했습니다." }); }
        try {
          const res = (await queueLeadAutomations(docId)) as any;
          if (res?.createdCount === 0 && (res?.skippedCount ?? 0) > 0) throw new TRPCError({ code: "CONFLICT", message: "모든 메시지 작업이 이미 존재합니다." });
        } catch (e: any) { if (e?.code === "CONFLICT" || e?.message?.includes("CONFLICT")) throw e; captureServerError(e, { stage: "consultations.resendSms", docId }); }
        try { await createConsultationActivity({ consultationId: docId, type: "reminder", channel: "sms", body: "기존 안내 문자 재발송 요청" }); } catch (e) { captureServerError(e, { stage: "consultations.resendSms.activity", docId }); }
        return { id: docId, isDuplicate: true, success: true };
      }
      const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
      await assertRateLimit(`consultation:${ip}`, { maxRequests: 5, windowMs: 15 * 60 * 1000 });
      return withDegradedIntake(input as any, { ipHash: hashIp(ip) }, () => createConsultationCore({ ...(input as any), ipHash: hashIp(ip) }));
    }),
});
