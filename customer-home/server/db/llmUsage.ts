import { firestore } from "../_core/firestore.js";
import { fromFirestoreDoc, toFirestoreDoc } from "./partnerTypes.js";

// COST TABLE (USD per 1,000 tokens)
// Source: Official Pricing pages (Google Cloud Vertex AI / Gemini API, OpenAI API, Anthropic API)
export const LLM_PRICING: Record<string, { inputPer1k: number; outputPer1k: number }> = {
  "gemini-1.5-flash": { inputPer1k: 0.000075, outputPer1k: 0.0003 },
  "gemini-1.5-pro": { inputPer1k: 0.00125, outputPer1k: 0.005 },
  "gpt-4o": { inputPer1k: 0.0025, outputPer1k: 0.01 },
  "gpt-4o-mini": { inputPer1k: 0.00015, outputPer1k: 0.0006 },
  "claude-3-5-sonnet": { inputPer1k: 0.003, outputPer1k: 0.015 },
  "claude-3-5-haiku": { inputPer1k: 0.0008, outputPer1k: 0.004 },
  default: { inputPer1k: 0.001, outputPer1k: 0.003 },
};

export interface LlmUsageRecord {
  id?: string;
  provider: "gemini" | "openai" | "anthropic" | string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  callerType: string;
  actorId: string;
  createdAt: Date;
  success: boolean;
  errorKind?: string;
  isEstimatedTokens?: boolean;
}

export function calculateEstimatedCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const pricing = LLM_PRICING[model] ?? LLM_PRICING.default;
  const cost = (inputTokens * pricing.inputPer1k + outputTokens * pricing.outputPer1k) / 1000;
  return Math.round(cost * 1000000) / 1000000;
}

export async function recordLlmUsage(data: Omit<LlmUsageRecord, "id" | "createdAt" | "estimatedCostUsd"> & { estimatedCostUsd?: number }): Promise<LlmUsageRecord> {
  const estimatedCostUsd = data.estimatedCostUsd ?? calculateEstimatedCostUsd(data.model, data.inputTokens, data.outputTokens);
  const docRef = firestore.collection("llmUsages").doc();
  const record: LlmUsageRecord = {
    ...data,
    id: docRef.id,
    estimatedCostUsd,
    createdAt: new Date(),
  };
  await docRef.set(toFirestoreDoc(record as unknown as Record<string, unknown>));
  return record;
}

export interface LlmUsageGroupSummary {
  provider: string;
  model: string;
  callerType: string;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
  totalCostUsd: number;
  count: number;
}

export interface LlmUsageSummaryResponse {
  groups: LlmUsageGroupSummary[];
  totalCalls: number;
  totalTokens: number;
  totalCostUsd: number;
}

export async function summarizeLlmUsage(options?: { from?: Date; to?: Date; all?: boolean }): Promise<LlmUsageSummaryResponse> {
  let query: FirebaseFirestore.Query = firestore.collection("llmUsages");
  if (options?.from) {
    query = query.where("createdAt", ">=", options.from);
  } else if (!options?.all) {
    const defaultFrom = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    query = query.where("createdAt", ">=", defaultFrom);
  }
  if (options?.to) {
    query = query.where("createdAt", "<=", options.to);
  }

  const snapshot = await (typeof (query as any).limit === "function" ? (query as any).limit(5000) : query).get();
  if (snapshot.empty) {
    return { groups: [], totalCalls: 0, totalTokens: 0, totalCostUsd: 0 };
  }

  const groupMap = new Map<string, LlmUsageGroupSummary>();
  let grandTotalTokens = 0;
  let grandTotalCost = 0;

  for (const doc of snapshot.docs) {
    const item = fromFirestoreDoc<LlmUsageRecord>(doc);
    const key = `${item.provider}::${item.model}::${item.callerType ?? "unknown"}`;
    const input = item.inputTokens ?? 0;
    const output = item.outputTokens ?? 0;
    const tokens = input + output;
    const cost = item.estimatedCostUsd ?? 0;

    grandTotalTokens += tokens;
    grandTotalCost += cost;

    const existing = groupMap.get(key);
    if (existing) {
      existing.totalInputTokens += input;
      existing.totalOutputTokens += output;
      existing.totalTokens += tokens;
      existing.totalCostUsd += cost;
      existing.count += 1;
    } else {
      groupMap.set(key, {
        provider: item.provider,
        model: item.model,
        callerType: item.callerType ?? "general",
        totalInputTokens: input,
        totalOutputTokens: output,
        totalTokens: tokens,
        totalCostUsd: cost,
        count: 1,
      });
    }
  }

  return {
    groups: Array.from(groupMap.values()),
    totalCalls: snapshot.docs.length,
    totalTokens: grandTotalTokens,
    totalCostUsd: Math.round(grandTotalCost * 10000) / 10000,
  };
}
