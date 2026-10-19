import { z } from "zod";
import { TermMonthsSchema, CareTypeSchema, type TermMonths, type CareType } from "../../shared/pricing.js";
import { getPublishedProducts } from "../db/catalogLoad.js";
import { getPublicPricingRules } from "../db/pricingRulesRead.js";
import { quoteForAgent, isProductVisible } from "./agentCatalog.js";
import { firestore } from "../_core/firestore.js";

export const PRODUCT_INTEREST_DEPRECATION_DEADLINE = "2026-11-20";

export const AgentProductInputSchema = z.object({
  productId: z.string().trim().min(1, "productId is required").max(64).regex(/^[A-Za-z0-9_-]+$/, "productId must match ^[A-Za-z0-9_-]+$"),
  termMonths: TermMonthsSchema,
  careType: CareTypeSchema,
}).strict();

export type AgentProductInput = z.infer<typeof AgentProductInputSchema>;

export function formatTermForPlan(termMonths: number): string {
  if (termMonths % 12 === 0) {
    return `${termMonths / 12}년`;
  }
  return `${termMonths}개월`;
}

export type VerifyAgentProductResult =
  | { ok: true; product: any; quote: NonNullable<ReturnType<typeof quoteForAgent>> }
  | { ok: false; status: 404; error: "product_not_found"; message: string }
  | { ok: false; status: 400; error: "unsupported_term_or_care"; message: string };

export async function verifyAgentProduct(
  input: AgentProductInput
): Promise<VerifyAgentProductResult> {
  const prods = await getPublishedProducts();
  const product = prods.find((p) => String(p.id) === input.productId);
  if (!product || !isProductVisible(product)) {
    return { ok: false, status: 404, error: "product_not_found", message: "제품을 찾을 수 없습니다." };
  }

  const rules = await getPublicPricingRules();
  const quote = quoteForAgent(product, rules, {
    termMonths: input.termMonths,
    careType: input.careType,
  });

  if (!quote) {
    return { ok: false, status: 400, error: "unsupported_term_or_care", message: "해당 약정 또는 관리 방식은 지원하지 않습니다." };
  }

  return { ok: true, product, quote };
}

export interface IntakePlanAndSnapshot {
  planJson: {
    productIds: string[];
    monthlyTotal?: number;
    term?: string;
  };
  productCheck: "verified" | "unverified";
  agentQuote?: {
    productId: string;
    productName: string;
    termMonths: number;
    careType: string;
    monthlyFee: number;
    promoMonthlyFee?: number;
    totalRental: number;
    priceVersion: number;
    rulesVersion: number;
    computedAt: string;
  };
}

export function prepareIntakePlanAndSnapshot(
  verified: { product: any; quote: NonNullable<ReturnType<typeof quoteForAgent>> } | null,
  fallbackProductInterest?: string[]
): IntakePlanAndSnapshot {
  if (verified) {
    const { product, quote } = verified;
    return {
      planJson: {
        productIds: [String(product.id || quote.productId)],
        monthlyTotal: quote.monthlyFee,
        term: formatTermForPlan(quote.termMonths),
      },
      productCheck: "verified",
      agentQuote: {
        productId: quote.productId,
        productName: String(product.name || ""),
        termMonths: quote.termMonths,
        careType: quote.careType,
        monthlyFee: quote.monthlyFee,
        promoMonthlyFee: quote.promoMonthlyFee,
        totalRental: quote.totalRental,
        priceVersion: quote.priceVersion,
        rulesVersion: quote.rulesVersion,
        computedAt: quote.computedAt,
      },
    };
  }
  return {
    planJson: {
      productIds: fallbackProductInterest || [],
      term: "미정",
    },
    productCheck: "unverified",
    agentQuote: undefined,
  };
}

export async function saveAgentIntakeMetadata(
  consultationId: string,
  metadata: { agentQuote?: any; productCheck: "verified" | "unverified" }
): Promise<void> {
  if (!consultationId) return;
  await firestore.collection("consultationRequests").doc(consultationId).set({
    productCheck: metadata.productCheck,
    ...(metadata.agentQuote ? { agentQuote: metadata.agentQuote } : {}),
  }, { merge: true });
}
