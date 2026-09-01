import { z } from "zod";
import { presidentProcedure, router } from "../_core/trpc.js";
import { createAuditLog, getSystemConfig } from "../db.js";
import { maskSecretString } from "./systemConfigs.js";
import { summarizeLlmUsage } from "../db/llmUsage.js";

// Note: Real API keys are not yet configured. Currently "키 없음" and "인증 실패" paths
// can be tested. "연결 성공" path will be verified once official API keys are issued.

function extractRawKey(val: unknown): string {
  if (!val) return "";
  if (typeof val === "string") return val.trim();
  if (typeof val === "object" && !Array.isArray(val)) {
    const record = val as Record<string, unknown>;
    if (typeof record.key === "string" && record.key.trim() !== "") return record.key.trim();
    if (typeof record.apiKey === "string" && record.apiKey.trim() !== "") return record.apiKey.trim();
    if (typeof record.secretKey === "string" && record.secretKey.trim() !== "") return record.secretKey.trim();
  }
  return "";
}

export type LlmErrorCategory = "키 없음" | "인증 실패" | "할당량 초과" | "네트워크 오류" | "기타";

export const llmOpsRouter = router({
  testConnection: presidentProcedure
    .input(z.object({ provider: z.enum(["gemini", "openai", "anthropic"]) }))
    .mutation(async ({ input, ctx }) => {
      const { provider } = input;
      const configKey = `llm.${provider}`;
      const cfg = await getSystemConfig(configKey);
      const rawKey = extractRawKey(cfg?.valueJson);

      const actorId = ctx.user?.openId ?? "firebase-admin";

      if (!rawKey) {
        await createAuditLog({
          actorId,
          actorEmail: ctx.user?.email ?? null,
          action: "llm_ops.test_connection",
          entityType: "llm_provider",
          entityId: provider,
          afterJson: { result: "키 없음" },
        });

        return {
          ok: false,
          latencyMs: 0,
          message: "키 없음",
          errorCategory: "키 없음" as LlmErrorCategory,
        };
      }

      const startTime = Date.now();
      let ok = false;
      let errorCategory: LlmErrorCategory = "기타";
      let statusMsg = "연결 실패";

      try {
        let res: Response;
        if (provider === "gemini") {
          res = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": rawKey,
            },
          });
        } else if (provider === "openai") {
          res = await fetch("https://api.openai.com/v1/models", {
            method: "GET",
            headers: { Authorization: `Bearer ${rawKey}` },
          });
        } else {
          res = await fetch("https://api.anthropic.com/v1/models", {
            method: "GET",
            headers: {
              "x-api-key": rawKey,
              "anthropic-version": "2023-06-01",
            },
          });
        }

        const latencyMs = Date.now() - startTime;

        if (res.ok) {
          ok = true;
          statusMsg = "연결 성공";
          errorCategory = "기타";
        } else if (res.status === 401 || res.status === 403) {
          errorCategory = "인증 실패";
          statusMsg = "인증 실패";
        } else if (res.status === 429) {
          errorCategory = "할당량 초과";
          statusMsg = "할당량 초과";
        } else {
          errorCategory = "기타";
          statusMsg = `기타 오류 (상태: ${res.status})`;
        }

        await createAuditLog({
          actorId,
          actorEmail: ctx.user?.email ?? null,
          action: "llm_ops.test_connection",
          entityType: "llm_provider",
          entityId: provider,
          afterJson: { result: statusMsg, ok, latencyMs },
        });

        return {
          ok,
          latencyMs,
          message: statusMsg,
          errorCategory: ok ? undefined : errorCategory,
        };
      } catch (_err) {
        const latencyMs = Date.now() - startTime;
        await createAuditLog({
          actorId,
          actorEmail: ctx.user?.email ?? null,
          action: "llm_ops.test_connection",
          entityType: "llm_provider",
          entityId: provider,
          afterJson: { result: "네트워크 오류", ok: false, latencyMs },
        });

        return {
          ok: false,
          latencyMs,
          message: "네트워크 오류",
          errorCategory: "네트워크 오류" as LlmErrorCategory,
        };
      }
    }),

  getUsageSummary: presidentProcedure
    .input(z.object({ from: z.string().optional(), to: z.string().optional() }).optional())
    .query(async ({ input }) => {
      const fromDate = input?.from ? new Date(input.from) : undefined;
      const toDate = input?.to ? new Date(input.to) : undefined;
      return summarizeLlmUsage({ from: fromDate, to: toDate });
    }),

  getApiKeysStatus: presidentProcedure.query(async () => {
    const providers = ["gemini", "openai", "anthropic"] as const;
    const statuses = await Promise.all(
      providers.map(async (provider) => {
        const key = `llm.${provider}`;
        const cfg = await getSystemConfig(key);
        const rawKey = extractRawKey(cfg?.valueJson);
        const hasValue = rawKey.length > 0;
        return {
          provider,
          configKey: key,
          hasValue,
          maskedPreview: hasValue ? maskSecretString(rawKey) : "미설정",
          updatedAt: cfg?.updatedAt ?? null,
          updatedBy: cfg?.updatedBy ?? null,
        };
      })
    );
    return statuses;
  }),
});
