import { z } from "zod";
import type { Request, Response } from "express";
import { router } from "../_core/trpc.js";
import { captureServerError } from "../_core/monitoring.js";
import { jsonErrorHandler } from "../_core/errorHandler.js";
import { rateGuard } from "../db/rateGuard.js";
import { createConsultationCore } from "./consultations.js";
import { recordAgentIntakeReceived, confirmAgentConsultation, getAgentConsultationByToken, isTokenFailBlocked } from "../db/agentIntake.js";
import { getConsultationRequestById } from "../db.js";
import { normalizePhone } from "../../shared/phone.js";
import { decryptLeadField, maskDisplayName } from "../db/leadCrypto.js";
import { sendAgentConfirmSms, type SendAgentConfirmSmsResult } from "../agent/agentConfirmSms.js";
import { createNotification } from "../db/notifications.js";
import { getTermsLegalMeta } from "../db/consultationPostCreate.js";
import {
  AgentProductInputSchema,
  verifyAgentProduct,
  prepareIntakePlanAndSnapshot,
  saveAgentIntakeMetadata,
} from "../agent/agentIntakeProduct.js";

export const agentIntakeRouter = router({});

export const AgentIntakeSchema = z.object({
  name: z.string().trim().min(1, "name is required").max(120),
  phone: z.string().trim().transform((val, ctx) => {
    const norm = normalizePhone(val);
    if (!norm || !/^01[016789]\d{7,8}$/.test(norm)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "유효한 한국 휴대전화 번호여야 합니다." });
      return z.NEVER;
    }
    return norm;
  }),
  product: AgentProductInputSchema.optional(),
  productInterest: z.array(z.string().max(96)).optional(),
  housingType: z.string().max(64).optional(),
  preferredTime: z.string().max(64).optional(),
  consentAsserted: z.literal(true),
  agent: z.object({
    name: z.string().trim().min(1, "agent.name is required").max(64),
    version: z.string().max(32).optional(),
    contact: z.string().refine((v) => !v || z.string().email().safeParse(v).success || z.string().url().safeParse(v).success, "agent.contact must be a valid email or URL").optional(),
  }).strict(),
  idempotencyKey: z.string().uuid("idempotencyKey must be a valid UUID"),
}).strict().superRefine((data, ctx) => {
  if (!data.product && (!data.productInterest || data.productInterest.length === 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "product 또는 productInterest 중 최소 하나는 필수입니다.",
      path: ["productInterest"],
    });
  }
});

export type AgentIntakeInput = z.infer<typeof AgentIntakeSchema>;

function getReqIp(req: Request): string {
  return (req.ip || req.headers["x-forwarded-for"] || "127.0.0.1").toString().split(",")[0].trim();
}

export async function handleAgentConsultationPost(req: Request, res: Response) {
  const parsed = AgentIntakeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "BAD_REQUEST", message: parsed.error.issues.map((i) => i.message).join(", ") });
  }
  const input = parsed.data;

  let verified: { product: any; quote: any } | null = null;
  if (input.product) {
    const vRes = await verifyAgentProduct(input.product);
    if (!vRes.ok) {
      return res.status(vRes.status).json({ error: vRes.error, message: vRes.message });
    }
    verified = { product: vRes.product, quote: vRes.quote };
  }

  const existing = await getConsultationRequestById(input.idempotencyKey);
  if (existing) {
    return res.status(200).json({ id: existing.id, status: "pending_confirmation", message: "고객 확인 후 접수가 확정됩니다" });
  }

  const ip = getReqIp(req), phoneHash = rateGuard.hashPhoneNumber(input.phone);
  const [ipLimit, phoneLimit] = await Promise.all([
    rateGuard.checkRateGuardLimit(`agent:ip:${ip}`, 10, 3600_000),
    rateGuard.checkRateGuardLimit(`agent:phone:${phoneHash}`, 3, 86400_000),
  ]);
  if (!ipLimit.allowed || !phoneLimit.allowed) {
    return res.status(429).json({ error: "TOO_MANY_REQUESTS", message: "요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요." });
  }

  const { planJson, productCheck, agentQuote } = prepareIntakePlanAndSnapshot(verified, input.productInterest);

  const created = await createConsultationCore({
    idempotencyKey: input.idempotencyKey, name: input.name, phone: input.phone,
    preferredAt: new Date(Date.now() + 24 * 3600_000), planJson,
    source: "agent", status: "agent_pending_confirmation", origin: "agent", agent: input.agent,
    contactPreference: { mode: "call", channels: ["sms", "phone"], note: input.preferredTime || input.housingType || "" }, consent: false,
    productCheck, ...(agentQuote ? { agentQuote } : {}),
  } as any);

  if ((created as any).isDuplicate) {
    return res.status(200).json({ status: "duplicate", message: "이미 24시간 이내에 접수된 상담 내역이 있습니다." });
  }

  await saveAgentIntakeMetadata(created.id, { productCheck, agentQuote }).catch((err) =>
    captureServerError(err, { stage: "agentIntake.saveMetadata" })
  );

  await recordAgentIntakeReceived({
    consultationId: created.id, agent: input.agent, ip, submittedFields: Object.keys(req.body || {}), idempotencyKey: input.idempotencyKey,
  }).catch((err) => captureServerError(err, { stage: "agentIntake.auditLog" }));

  let smsResult: SendAgentConfirmSmsResult | null = null, smsThrew = false;
  if (created.confirmationToken) {
    try {
      smsResult = await sendAgentConfirmSms({ consultationId: created.id, phone: input.phone, rawToken: created.confirmationToken });
    } catch (err) {
      smsThrew = true;
      captureServerError(err, { stage: "agentIntake.confirmSms" });
    }
  }

  const smsText = smsThrew || !smsResult || smsResult.status === "failed" ? "실패"
    : smsResult.status === "sent" ? "발송됨"
    : smsResult.reason === "provider_not_ready" || smsResult.reason === "flag_off" ? "보류(문자 업체 미연결)" : "보류(한도)";

  await createNotification({
    type: "system", title: "AI 에이전트 상담 접수 — 고객 확인 대기", message: `${maskDisplayName(input.name)} 고객 · 확인 문자 ${smsText}`,
    targetRoles: ["president", "super_admin"], consultationId: created.id,
  }).catch((err) => captureServerError(err, { stage: "agentIntake.notify" }));

  return res.status(200).json({ id: created.id, status: "pending_confirmation", message: "고객 확인 후 접수가 확정됩니다" });
}

export async function handleAgentConfirmPost(req: Request, res: Response) {
  if (req.body?.privacyAgreed !== true || req.body?.termsAgreed !== true) {
    return res.status(400).json({ error: "CONSENT_REQUIRED", message: "개인정보 수집·이용 및 이용약관 동의가 필요합니다." });
  }

  const ip = getReqIp(req);
  const ipLimit = await rateGuard.checkRateGuardLimit(`agentconfirm:ip:${ip}`, 20, 3600_000);
  if (!ipLimit.allowed) return res.status(429).json({ error: "TOO_MANY_REQUESTS", message: "확인 요청 한도를 초과했습니다." });
  if (await isTokenFailBlocked(ip)) return res.status(429).json({ error: "TOO_MANY_REQUESTS", message: "확인 실패 한도를 초과했습니다." });

  try {
    const token = req.body?.token || req.query?.token || req.params?.token;
    if (!token || typeof token !== "string") {
      await rateGuard.checkRateGuardLimit(`agentconfirm:fail:ip:${ip}`, 5, 3600_000);
      return res.status(400).json({ error: "BAD_REQUEST", message: "token이 필요합니다." });
    }
    const termsMeta = await getTermsLegalMeta();
    const result = await confirmAgentConsultation(token, {
      privacyAgreed: req.body?.privacyAgreed,
      termsAgreed: req.body?.termsAgreed,
      termsMeta,
    });
    return res.status(200).json({ ok: true, ...result });
  } catch (err: any) {
    const status = err.statusCode || 400;
    if (status === 404) {
      const failCheck = await rateGuard.checkRateGuardLimit(`agentconfirm:fail:ip:${ip}`, 5, 3600_000);
      if (!failCheck.allowed) return res.status(429).json({ error: "TOO_MANY_REQUESTS", message: "확인 실패 한도를 초과했습니다." });
    }
    if (status === 500) return jsonErrorHandler(err, req, res, () => {});
    return res.status(status).json({
      error: err.code || (status === 404 ? "NOT_FOUND" : status === 409 ? "INVALID_STATUS" : status === 410 ? "EXPIRED" : "CONFIRM_FAILED"),
      message: err.message,
    });
  }
}

export async function handleAgentConfirmGet(req: Request, res: Response) {
  const ip = getReqIp(req);
  const ipLimit = await rateGuard.checkRateGuardLimit(`agentconfirm:ip:${ip}`, 20, 3600_000);
  if (!ipLimit.allowed) return res.status(429).json({ error: "TOO_MANY_REQUESTS", message: "확인 요청 한도를 초과했습니다." });
  if (await isTokenFailBlocked(ip)) return res.status(429).json({ error: "TOO_MANY_REQUESTS", message: "확인 실패 한도를 초과했습니다." });

  try {
    const { token } = req.params;
    const record = await getAgentConsultationByToken(token);
    if (!record) {
      const failCheck = await rateGuard.checkRateGuardLimit(`agentconfirm:fail:ip:${ip}`, 5, 3600_000);
      if (!failCheck.allowed) return res.status(429).json({ error: "TOO_MANY_REQUESTS", message: "확인 실패 한도를 초과했습니다." });
      return res.status(404).json({ error: "NOT_FOUND", message: "상담 접수 내역을 찾을 수 없습니다." });
    }

    const rawName = decryptLeadField(record.name, false) || "고객";
    const maskedName = rawName.length > 2 ? `${rawName[0]}*${rawName.slice(-1)}` : `${rawName[0]}*`;
    const digits = decryptLeadField(record.phone, false).replace(/\D/g, "");
    const maskedPhone = digits.length >= 10 ? `${digits.slice(0, 3)}-****-${digits.slice(-4)}` : "010-****-****";

    return res.status(200).json({ status: record.status, maskedName, maskedPhone, productInterest: record.planJson?.productIds || [] });
  } catch (err: any) {
    return jsonErrorHandler(err, req, res, () => {});
  }
}
