import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { ENV } from "../_core/env.js";
import { firebaseAgentProcedure, managerProcedure, presidentProcedure, developerProcedure, publicProcedure, router } from "../_core/trpc.js";
import { normalizeRole } from "../_core/roles.js";
import { createAuditLog, getSystemConfig, isServerSecretKey, listAgentSafeSystemConfigs, listAllSystemConfigs, listPublicSystemConfigs, setSystemConfig } from "../db.js";
import { getIntakeSchema, saveIntakeSchema } from "../db/intakePackets.js";
import { getEffectiveIntakeSchema } from "../db/intakeSchemaGate.js";
import { scaleProcedures } from "../procedures/systemConfigsScale.js";
import { HOME_BENEFITS_KEY, SITE_VERIFICATION_KEY, homeBenefitsSchema, siteVerificationSchema } from "../../shared/homeBenefits.js";
import { isDeveloperOnlyKey, isClosedFromPresidentList } from "../systemConfigKeys.js";
import { validateSingleConfigValue, saveManySystemConfigs } from "../db/systemConfigBatch.js";

export function maskSecretString(str: string | undefined | null): string {
  if (!str || typeof str !== "string") return "";
  const trimmed = str.trim();
  if (trimmed.length < 8) return "••••";
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export const NON_SECRET_FIELDS = new Set(["senderPhone", "kakaoPfId", "optOutNumber", "endpoint", "region", "model", "baseUrl", "provider", "userId", "testMode"]);

export function sanitizeSecretRecord(record: Record<string, unknown>): Record<string, unknown> {
  const sanitized: Record<string, unknown> = { masked: true };
  let hasAnyValue = false;
  for (const [k, v] of Object.entries(record)) {
    if (typeof v === "string" && v.trim().length > 0) {
      hasAnyValue = true;
      if (NON_SECRET_FIELDS.has(k)) {
        sanitized[k] = v;
      } else {
        sanitized[k + "Masked"] = maskSecretString(v);
      }
    } else {
      sanitized[k] = v;
    }
  }
  sanitized.hasValue = hasAnyValue;
  return sanitized;
}

export const systemConfigsRouter = router({
  ...scaleProcedures,
  health: developerProcedure.query(async () => {
    const isR2Configured = Boolean(ENV.r2AccountId && ENV.r2AccessKeyId && ENV.r2SecretAccessKey && ENV.r2PublicUrl);
    const isRedisConfigured = Boolean(ENV.upstashRedisRestUrl && ENV.upstashRedisRestToken);
    const { getRecentCspViolationCount } = await import("../db/cspReports.js");
    const cspViolationsCount = await getRecentCspViolationCount(24);
    return {
      service: "rental-home-experience",
      timestamp: new Date().toISOString(),
      checks: {
        config: "ok",
        r2: isR2Configured ? "configured" : "missing",
        redis: isRedisConfigured ? "configured" : "missing",
        sensitiveEnvelope: ENV.sensitiveEnvelopeKey ? "configured" : "inactive_warning",
        csp: "report-only",
        cspViolationsCount,
        rateLimitBackend: isRedisConfigured ? "redis" : "memory",
        bodyLimit: "1mb",
      },
    };
  }),
  public: publicProcedure.query(async () => listPublicSystemConfigs()),
  listAgentSafe: firebaseAgentProcedure.query(async () => listAgentSafeSystemConfigs()),
  intakeSchema: publicProcedure.query(async () => getIntakeSchema()),
  portalIntakeSchema: publicProcedure.query(async () => getEffectiveIntakeSchema()),
  saveIntakeSchema: presidentProcedure
    .input(
      z.object({
        version: z.number().int().default(1),
        contractorTypes: z.array(z.enum(["individual", "soleProprietor", "corporate", "nonProfit"])),
        fields: z.array(
          z.object({
            key: z.string().min(1).max(64),
            label: z.string().min(1).max(100),
            type: z.enum(["text", "date", "select", "phone", "address", "file", "checkbox", "sensitive"]),
            required: z.record(z.enum(["individual", "soleProprietor", "corporate", "nonProfit"]), z.boolean()),
            options: z.array(z.string()).optional(),
            help: z.string().optional(),
            hqOrder: z.number().int(),
          })
        ),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "admin";
      const actorName = ctx.user?.name ?? "운영자";
      return saveIntakeSchema(input, { id: actorId, name: actorName });
    }),
  list: presidentProcedure.query(async ({ ctx }) => {
    const allConfigs = await listAllSystemConfigs();
    const role = normalizeRole(ctx.user?.role);
    const isDeveloper = role === "super_admin" || ctx.user?.openId === ENV.ownerOpenId;
    const filtered = isDeveloper
      ? allConfigs
      : allConfigs.filter((c) => !isClosedFromPresidentList(c.key ?? c.id));
    return filtered.map((cfg) => {
      if (cfg.isSecret === 1 || isServerSecretKey(cfg.key) || isServerSecretKey(cfg.id ?? "")) {
        const rawVal = cfg.valueJson;
        let maskedVal: Record<string, unknown> = { masked: true, hasValue: false };
        if (typeof rawVal === "string") {
          const str = rawVal.trim();
          maskedVal = { masked: true, hasValue: str.length > 0, maskedPreview: maskSecretString(str) };
        } else if (rawVal && typeof rawVal === "object" && !Array.isArray(rawVal)) {
          maskedVal = sanitizeSecretRecord(rawVal as Record<string, unknown>);
        }
        return { ...cfg, valueJson: maskedVal, updatedAt: cfg.updatedAt, updatedBy: cfg.updatedBy };
      }
      return cfg;
    });
  }),
  save: presidentProcedure
    .input(z.object({ key: z.string().min(1), valueJson: z.unknown(), isSecret: z.number().int().default(0) }))
    .mutation(async ({ input, ctx }) => {
      const trimmedKey = input.key.trim();
      if (!/^[A-Za-z0-9_.:-]{1,64}$/.test(trimmedKey)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "잘못된 설정 키 형식입니다." });
      }
      const role = normalizeRole(ctx.user?.role);
      const isDeveloper = role === "super_admin" || ctx.user?.openId === ENV.ownerOpenId;
      if (isDeveloperOnlyKey(trimmedKey) && !isDeveloper) {
        throw new TRPCError({ code: "FORBIDDEN", message: "[보안 차단] 개발자 전용 설정 키는 개발자 권한이 필요합니다." });
      }
      let finalValueJson = input.valueJson;
      if (trimmedKey === HOME_BENEFITS_KEY) {
        if (input.isSecret === 1) throw new TRPCError({ code: "BAD_REQUEST", message: "공개 설정은 비밀로 저장할 수 없습니다" });
        const parsed = homeBenefitsSchema.safeParse(input.valueJson);
        if (!parsed.success) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid home_benefits" });
        finalValueJson = parsed.data;
      } else if (trimmedKey === SITE_VERIFICATION_KEY) {
        if (input.isSecret === 1) throw new TRPCError({ code: "BAD_REQUEST", message: "공개 설정은 비밀로 저장할 수 없습니다" });
        const parsed = siteVerificationSchema.safeParse(input.valueJson);
        if (!parsed.success) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid site_verification" });
        finalValueJson = parsed.data;
      } else {
        finalValueJson = validateSingleConfigValue(trimmedKey, input.valueJson);
      }
      const isPublicOverride = trimmedKey === HOME_BENEFITS_KEY || trimmedKey === SITE_VERIFICATION_KEY;
      const isSecretConfig = isPublicOverride ? false : isServerSecretKey(trimmedKey, input.isSecret);
      if (isSecretConfig && !isDeveloper) {
        throw new TRPCError({ code: "FORBIDDEN", message: "[보안 차단] API 키 및 비밀 설정은 개발자 센터에서만 수정할 수 있습니다." });
      }
      if (isSecretConfig) {
        const existing = await getSystemConfig(trimmedKey);
        if (existing?.valueJson) {
          const existingVal = existing.valueJson;
          if (typeof input.valueJson === "string") {
            if (input.valueJson.trim() === "" && typeof existingVal === "string" && existingVal.trim() !== "") {
              finalValueJson = existingVal;
            }
          } else if (input.valueJson && typeof input.valueJson === "object" && !Array.isArray(input.valueJson)) {
            const inputObj = { ...(input.valueJson as Record<string, unknown>) };
            const existingObj = existingVal && typeof existingVal === "object" ? (existingVal as Record<string, unknown>) : {};
            for (const [k, v] of Object.entries(inputObj)) {
              if (typeof v === "string" && v.trim() === "" && typeof existingObj[k] === "string" && (existingObj[k] as string).trim() !== "" && !NON_SECRET_FIELDS.has(k)) {
                inputObj[k] = existingObj[k];
              }
            }
            finalValueJson = inputObj;
          }
        }
      }
      const actorId = ctx.user?.openId ?? "firebase-admin";
      const finalIsSecret = isSecretConfig ? 1 : 0;
      await setSystemConfig({ key: trimmedKey, valueJson: finalValueJson, isSecret: finalIsSecret, updatedBy: actorId });
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "system_config.save",
        entityType: "system_configuration",
        entityId: trimmedKey,
        afterJson: { isSecret: finalIsSecret, key: trimmedKey },
      });
      return { success: true };
    }),
  saveMany: presidentProcedure
    .input(
      z.object({
        entries: z
          .array(z.object({ key: z.string().min(1), valueJson: z.unknown(), isSecret: z.number().int().default(0) }))
          .min(1)
          .max(5),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const role = normalizeRole(ctx.user?.role);
      const isDeveloper = role === "super_admin" || ctx.user?.openId === ENV.ownerOpenId;
      return saveManySystemConfigs(
        input.entries,
        { id: ctx.user?.openId ?? "firebase-admin", email: ctx.user?.email ?? null },
        isDeveloper
      );
    }),
  exportStaticSnapshot: developerProcedure.mutation(async () => {
    const scriptPath = "../../scripts/export-static-snapshot.mjs";
    const mod = (await import(scriptPath)) as { exportStaticSnapshot: () => Promise<{ success: boolean; itemCount?: number }> };
    return mod.exportStaticSnapshot();
  }),
});
