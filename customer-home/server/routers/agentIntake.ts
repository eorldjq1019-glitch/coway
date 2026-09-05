import { z } from "zod";
import type { Request, Response } from "express";
import { router } from "../_core/trpc.js";
import { captureServerError } from "../_core/monitoring.js";
import { rateGuard } from "../db/rateGuard.js";
import { createConsultationCore } from "./consultations.js";
import { recordAgentIntakeReceived, confirmAgentConsultation, getAgentConsultationByToken } from "../db/agentIntake.js";
import { getConsultationRequestById } from "../db.js";

export const agentIntakeRouter = router({});

export const AgentIntakeSchema = z
  .object({
    name: z.string().trim().min(1, "name is required").max(120),
    phone: z.string().trim().min(1, "phone is required"),
    productInterest: z.array(z.string().max(96)).min(1, "at least one product interest required"),
    housingType: z.string().max(64).optional(),
    preferredTime: z.string().max(64).optional(),
    consentAsserted: z.literal(true),
    agent: z
      .object({
        name: z.string().trim().min(1, "agent.name is required"),
        version: z.string().max(32).optional(),
        contact: z.string().max(120).optional(),
      })
      .strict(),
    idempotencyKey: z.string().uuid("idempotencyKey must be a valid UUID"),
  })
  .strict();

export type AgentIntakeInput = z.infer<typeof AgentIntakeSchema>;

export async function handleAgentConsultationPost(req: Request, res: Response) {
  // If phone is missing or invalid, or extra fields present -> 400
  const parsed = AgentIntakeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "BAD_REQUEST",
      message: parsed.error.issues.map((i) => i.message).join(", "),
      issues: parsed.error.issues,
    });
  }

  const input = parsed.data;
  const rawIp = (req.ip || req.headers["x-forwarded-for"] || "127.0.0.1").toString();
  const ip = rawIp.split(",")[0].trim();
  const phoneHash = rateGuard.hashPhoneNumber(input.phone);

  // Rate limiting: agent:ip 10/hr + agent:phone 3/day
  const [ipLimit, phoneLimit] = await Promise.all([
    rateGuard.checkRateGuardLimit(`agent:ip:${ip}`, 10, 3600_000),
    rateGuard.checkRateGuardLimit(`agent:phone:${phoneHash}`, 3, 86400_000),
  ]);

  if (!ipLimit.allowed || !phoneLimit.allowed) {
    return res.status(429).json({
      error: "TOO_MANY_REQUESTS",
      message: "요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.",
    });
  }

  // Idempotency check: if existing with same key, return identical response
  const existing = await getConsultationRequestById(input.idempotencyKey);
  if (existing) {
    return res.status(200).json({
      id: existing.id,
      status: "pending_confirmation",
      message: "고객 확인 후 접수가 확정됩니다",
    });
  }

  const submittedFields = Object.keys(req.body || {});
  const preferredDate = new Date(Date.now() + 24 * 3600_000);

  const created = await createConsultationCore({
    idempotencyKey: input.idempotencyKey,
    name: input.name,
    phone: input.phone,
    preferredAt: preferredDate,
    planJson: {
      productIds: input.productInterest,
      monthlyTotal: 0,
      term: "5년",
    },
    source: "agent",
    status: "agent_pending_confirmation",
    origin: "agent",
    agent: input.agent,
    contactPreference: {
      mode: "call",
      channels: ["sms", "phone"],
      note: input.preferredTime || input.housingType || "",
    },
    consent: true,
  } as any);

  await recordAgentIntakeReceived({
    consultationId: created.id,
    agent: input.agent,
    ip,
    submittedFields,
    idempotencyKey: input.idempotencyKey,
  }).catch((err) => {
    captureServerError(err, { stage: "agentIntake.auditLog" });
  });

  return res.status(200).json({
    id: created.id,
    status: "pending_confirmation",
    message: "고객 확인 후 접수가 확정됩니다",
  });
}

export async function handleAgentConfirmPost(req: Request, res: Response) {
  try {
    const token = req.body?.token || req.query?.token;
    if (!token || typeof token !== "string") {
      return res.status(400).json({ error: "BAD_REQUEST", message: "token이 필요합니다." });
    }
    const result = await confirmAgentConsultation(token);
    return res.json({ ok: true, ...result });
  } catch (err: any) {
    return res.status(400).json({ error: "CONFIRM_FAILED", message: err.message });
  }
}

export async function handleAgentConfirmGet(req: Request, res: Response) {
  try {
    const { token } = req.params;
    const record = await getAgentConsultationByToken(token);
    if (!record) {
      return res.status(404).json({ error: "NOT_FOUND", message: "상담 접수 내역을 찾을 수 없습니다." });
    }
    return res.json({
      id: record.id,
      name: record.name,
      phone: record.phone,
      status: record.status,
      productInterest: record.planJson?.productIds || [],
      createdAt: record.createdAt,
    });
  } catch (err: any) {
    return res.status(500).json({ error: "INTERNAL_ERROR", message: err.message });
  }
}
