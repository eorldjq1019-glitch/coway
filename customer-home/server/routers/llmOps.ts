import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { developerProcedure, presidentProcedure, router } from "../_core/trpc.js";
import { llmFetch } from "../_core/llmFetch.js";
import { createAuditLog, getSystemConfig } from "../db.js";
import { deleteSystemConfig } from "../db/admin.systemConfig.js";
import { LLM_PROVIDER_IDS, LLM_PROVIDERS, llmAuthHeaders } from "../llmProviders.js";
import { maskSecretString } from "./systemConfigs.js";
import { summarizeLlmUsage, recordLlmUsage } from "../db/llmUsage.js";
import { computeTranslateHash, getTranslateCache, saveTranslateCache } from "../db/llmTranslateCache.js";
import { claimAiJob, failAiJob } from "../db/aiJobClaim.js";

function extractRawKey(val: unknown): string {
  if (!val) return "";
  if (typeof val === "string") return val.trim();
  if (typeof val === "object" && !Array.isArray(val)) {
    const k = (val as Record<string, unknown>).key ?? (val as Record<string, unknown>).apiKey ?? (val as Record<string, unknown>).secretKey;
    if (typeof k === "string" && k.trim() !== "") return k.trim();
  }
  return "";
}

export type LlmErrorCategory = "키 없음" | "인증 실패" | "할당량 초과" | "네트워크 오류" | "기타";

export function classifyLlmError(status: number): { errorCategory: LlmErrorCategory; statusMsg: string; errorKind: string } {
  if (status === 401 || status === 403) return { errorCategory: "인증 실패", statusMsg: "인증 실패", errorKind: "인증 실패" };
  if (status === 429) return { errorCategory: "할당량 초과", statusMsg: "할당량 초과", errorKind: "할당량 초과" };
  return { errorCategory: "기타", statusMsg: `기타 오류 (상태: ${status})`, errorKind: `기타 오류 (상태: ${status})` };
}

export const llmOpsRouter = router({
  // 개발자 센터 전용 기능이다. 화면은 super_admin만 열 수 있는데 서버가 대표까지 통과시키면
  // API 직접 호출로 우회할 수 있어 등급을 맞춘다.
  testConnection: developerProcedure
    .input(z.object({ provider: z.enum(LLM_PROVIDER_IDS) }))
    .mutation(async ({ input, ctx }) => {
      const { provider } = input;
      const configKey = `llm.${provider}`;
      const cfg = await getSystemConfig(configKey);
      const rawKey = extractRawKey(cfg?.valueJson);
      const actorId = ctx.user?.openId ?? "firebase-admin";

      if (!rawKey) {
        await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "llm_ops.test_connection", entityType: "llm_provider", entityId: provider, afterJson: { result: "키 없음" } });
        return { ok: false, latencyMs: 0, message: "키 없음", errorCategory: "키 없음" as LlmErrorCategory };
      }

      const startTime = Date.now();
      try {
        const meta = LLM_PROVIDERS.find((p) => p.id === provider)!;
        const res = await llmFetch(meta.testUrl, { method: "GET", headers: llmAuthHeaders(meta.auth, rawKey) }, 10_000);
        const latencyMs = Date.now() - startTime;
        let ok = false;
        let errorCategory: LlmErrorCategory = "기타";
        let statusMsg = "연결 실패";

        if (res.ok) {
          ok = true;
          statusMsg = "연결 성공";
        } else {
          const classified = classifyLlmError(res.status);
          errorCategory = classified.errorCategory;
          statusMsg = classified.statusMsg;
        }

        await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "llm_ops.test_connection", entityType: "llm_provider", entityId: provider, afterJson: { result: statusMsg, ok, latencyMs } });
        return { ok, latencyMs, message: statusMsg, errorCategory: ok ? undefined : errorCategory };
      } catch (_err) {
        const latencyMs = Date.now() - startTime;
        await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "llm_ops.test_connection", entityType: "llm_provider", entityId: provider, afterJson: { result: "네트워크 오류", ok: false, latencyMs } });
        return { ok: false, latencyMs, message: "네트워크 오류", errorCategory: "네트워크 오류" as LlmErrorCategory };
      }
    }),

  translateProductText: presidentProcedure
    .input(z.object({ name: z.string().min(1, "제품명을 입력해주세요"), spec1: z.string().optional(), spec2: z.string().optional(), targetLangs: z.array(z.string()) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "firebase-admin";
      const allowedLangs = input.targetLangs.filter((l) => l !== "ko");
      const cfg = await getSystemConfig("llm.gemini");
      const rawKey = extractRawKey(cfg?.valueJson);

      if (!rawKey) {
        await recordLlmUsage({ provider: "gemini", model: "gemini-1.5-flash", inputTokens: 0, outputTokens: 0, callerType: "product-translate", actorId, success: false, errorKind: "API 키가 설정되지 않았습니다" });
        await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "llm.translate", entityType: "product_translation", entityId: input.name, afterJson: { targetLangs: allowedLangs, success: false, error: "API 키가 설정되지 않았습니다" } });
        return { ok: false, message: "API 키가 설정되지 않았습니다", errorCategory: "키 없음" as LlmErrorCategory, results: {} as Record<string, { name?: string; spec1?: string; spec2?: string }>, failedLangs: allowedLangs };
      }

      const sendCached = async (c: { results: Record<string, { name?: string; spec1?: string; spec2?: string }>; failedLangs: string[] }) => {
        await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "llm.translate.cached", entityType: "product_translation", entityId: input.name, afterJson: { targetLangs: allowedLangs, cached: true } });
        return { ok: true, message: c.failedLangs.length > 0 ? `일부 언어 번역 실패: ${c.failedLangs.join(", ")}` : "번역 성공", results: c.results, failedLangs: c.failedLangs };
      };

      const hash = computeTranslateHash(input.name, input.spec1, input.spec2, allowedLangs);
      const cached = await getTranslateCache(hash);
      if (cached) return sendCached(cached);

      const claim = await claimAiJob("translate", hash);
      if (claim.busy) throw new TRPCError({ code: "CONFLICT", message: "번역 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요." });
      const cachedAfterClaim = await getTranslateCache(hash);
      if (cachedAfterClaim) {
        if (claim.owner) await failAiJob("translate", hash, claim.owner);
        return sendCached(cachedAfterClaim);
      }

      const prompt = `Translate the following Korean product specifications into target languages: ${allowedLangs.join(", ")}.
Rules: 1. Keep precise product specs (no exaggeration/paraphrasing). 2. Keep brand/model names original (코웨이 -> Coway, model numbers intact). 3. Never change numbers or units (360°, 35m², 18,900원, etc., no currency conversion). 4. Return ONLY valid JSON mapping langCode -> { "name": "...", "spec1": "...", "spec2": "..." }.
Product Info: Name: ${input.name}, Spec1: ${input.spec1 ?? ""}, Spec2: ${input.spec2 ?? ""}`;

      try {
        const res = await llmFetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent", {
          method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": rawKey },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json" } }),
        }, 20_000);

        if (!res.ok) {
          if (claim.owner) await failAiJob("translate", hash, claim.owner);
          const classified = classifyLlmError(res.status);
          await recordLlmUsage({ provider: "gemini", model: "gemini-1.5-flash", inputTokens: 0, outputTokens: 0, callerType: "product-translate", actorId, success: false, errorKind: classified.errorKind });
          await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "llm.translate", entityType: "product_translation", entityId: input.name, afterJson: { targetLangs: allowedLangs, success: false, status: res.status } });
          return { ok: false, message: `API 호출 실패 (상태: ${res.status})`, errorCategory: classified.errorCategory, results: {}, failedLangs: allowedLangs };
        }

        const json = await res.json();
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
        const usage = json.usageMetadata;
        const inputTokens = usage?.promptTokenCount ?? Math.ceil(prompt.length / 4);
        const outputTokens = usage?.candidatesTokenCount ?? Math.ceil(text.length / 4);
        const isEstimated = !usage?.promptTokenCount;

        let parsed: Record<string, { name?: string; spec1?: string; spec2?: string }> = {};
        try { parsed = JSON.parse(text); } catch (_e) {
          if (claim.owner) await failAiJob("translate", hash, claim.owner);
          await recordLlmUsage({ provider: "gemini", model: "gemini-1.5-flash", inputTokens, outputTokens, callerType: "product-translate", actorId, success: false, errorKind: "JSON 파싱 실패", isEstimatedTokens: isEstimated });
          await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "llm.translate", entityType: "product_translation", entityId: input.name, afterJson: { targetLangs: allowedLangs, success: false, error: "JSON 파싱 실패" } });
          return { ok: false, message: "번역 결과 JSON 파싱에 실패했습니다.", errorCategory: "기타" as LlmErrorCategory, results: {}, failedLangs: allowedLangs };
        }

        const results: Record<string, { name?: string; spec1?: string; spec2?: string }> = {};
        const failedLangs: string[] = [];
        for (const lang of allowedLangs) {
          const item = parsed[lang];
          if (item && typeof item === "object") {
            const entry: { name?: string; spec1?: string; spec2?: string } = {};
            if (item.name) entry.name = String(item.name);
            if (item.spec1) entry.spec1 = String(item.spec1);
            if (item.spec2) entry.spec2 = String(item.spec2);
            results[lang] = entry;
          } else { failedLangs.push(lang); }
        }

        if (failedLangs.length === 0) {
          await saveTranslateCache(hash, { results, failedLangs });
        }
        const successRes = { ok: true, message: failedLangs.length > 0 ? `일부 언어 번역 실패: ${failedLangs.join(", ")}` : "번역 성공", results, failedLangs };
        if (claim.owner) await failAiJob("translate", hash, claim.owner);

        await recordLlmUsage({ provider: "gemini", model: "gemini-1.5-flash", inputTokens, outputTokens, callerType: "product-translate", actorId, success: true, isEstimatedTokens: isEstimated });
        await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "llm.translate", entityType: "product_translation", entityId: input.name, afterJson: { targetLangs: allowedLangs, success: true } });
        return successRes;
      } catch (err: any) {
        if (err instanceof TRPCError) throw err;
        if (claim.owner) await failAiJob("translate", hash, claim.owner);
        await recordLlmUsage({ provider: "gemini", model: "gemini-1.5-flash", inputTokens: 0, outputTokens: 0, callerType: "product-translate", actorId, success: false, errorKind: "네트워크 오류" });
        await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "llm.translate", entityType: "product_translation", entityId: input.name, afterJson: { targetLangs: allowedLangs, success: false, error: "네트워크 오류" } });
        return { ok: false, message: "네트워크 오류가 발생했습니다.", errorCategory: "네트워크 오류" as LlmErrorCategory, results: {}, failedLangs: allowedLangs };
      }
    }),

  getUsageSummary: developerProcedure
    .input(z.object({ from: z.string().optional(), to: z.string().optional() }).optional())
    .query(async ({ input }) => summarizeLlmUsage({
      from: input?.from ? new Date(input.from) : undefined,
      to: input?.to ? new Date(input.to) : undefined,
    })),

  deleteApiKey: developerProcedure
    .input(z.object({ provider: z.enum(LLM_PROVIDER_IDS) }))
    .mutation(async ({ input, ctx }) => {
      const configKey = `llm.${input.provider}`;
      const existing = await getSystemConfig(configKey);
      if (existing) await deleteSystemConfig(configKey);
      await createAuditLog({
        actorId: ctx.user?.openId ?? "firebase-admin",
        actorEmail: ctx.user?.email ?? null,
        action: "llm_ops.delete_key",
        entityType: "llm_provider",
        entityId: input.provider,
        afterJson: { configKey, existed: Boolean(existing) },
      });
      return { success: true, existed: Boolean(existing) };
    }),

  getApiKeysStatus: developerProcedure.query(async () => {
    return Promise.all(
      LLM_PROVIDERS.map(async ({ id: provider, name, placeholder }) => {
        const key = `llm.${provider}`;
        const cfg = await getSystemConfig(key);
        const rawKey = extractRawKey(cfg?.valueJson);
        const hasValue = rawKey.length > 0;
        return {
          provider, name, placeholder, configKey: key, hasValue,
          maskedPreview: hasValue ? maskSecretString(rawKey) : "미설정",
          updatedAt: cfg?.updatedAt ?? null, updatedBy: cfg?.updatedBy ?? null,
        };
      })
    );
  }),
});
