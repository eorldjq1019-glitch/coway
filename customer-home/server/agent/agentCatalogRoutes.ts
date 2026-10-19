import type { Express, Request, Response } from "express";
import { z } from "zod";
import { TermMonthsSchema, CareTypeSchema } from "../../shared/pricing.js";
import { rateGuard } from "../db/rateGuard.js";
import { getPublishedProducts } from "../db/catalogLoad.js";
import { getPublicPricingRules } from "../db/pricingRulesRead.js";
import { toAgentProduct, listAgentProducts, quoteForAgent, isProductVisible } from "./agentCatalog.js";
import { captureServerError } from "../_core/monitoring.js";

function getReqIp(req: Request): string {
  return (req.ip || req.headers["x-forwarded-for"] || "127.0.0.1").toString().split(",")[0].trim();
}

function getReqOrigin(req: Request): string {
  const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol || "https";
  const host = (req.headers["x-forwarded-host"] as string) || req.get("host") || "coway.cowaygoodlife.kr";
  return `${proto}://${host}`;
}

export const AgentQuoteInputSchema = z.object({
  productId: z.string().trim().min(1, "productId is required").max(64).regex(/^[A-Za-z0-9_-]+$/, "productId must match ^[A-Za-z0-9_-]+$"),
  termMonths: TermMonthsSchema,
  careType: CareTypeSchema,
}).strict();

export async function handleAgentProductsGet(req: Request, res: Response) {
  try {
    const ip = getReqIp(req);
    const limit = await rateGuard.checkRateGuardLimit(`agent:catalog:ip:${ip}`, 120, 3600_000);
    if (!limit.allowed) {
      const retrySec = Math.max(1, Math.ceil((limit.remainingMs || 3600_000) / 1000));
      res.setHeader("Retry-After", String(retrySec));
      return res.status(429).json({ error: "TOO_MANY_REQUESTS", message: "요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요." });
    }

    const prods = await getPublishedProducts();
    const { category, q, cursor, limit: rawLimit } = req.query;
    const parsedLimit = rawLimit !== undefined ? parseInt(String(rawLimit), 10) : 10;
    const origin = getReqOrigin(req);

    const result = listAgentProducts(prods, {
      category: typeof category === "string" ? category : undefined,
      q: typeof q === "string" ? q : undefined,
      cursor: typeof cursor === "string" ? cursor : undefined,
      limit: isNaN(parsedLimit) ? 10 : parsedLimit,
    });

    res.setHeader("Cache-Control", "public, max-age=60");
    return res.status(200).json({
      items: result.items.map((p) => toAgentProduct(p, origin)),
      nextCursor: result.nextCursor,
      total: result.total,
    });
  } catch (err) {
    captureServerError(err, { stage: "agentCatalog.products" });
    return res.status(500).json({ error: "INTERNAL_SERVER_ERROR", message: "서버 오류가 발생했습니다." });
  }
}

export async function handleAgentProductDetailGet(req: Request, res: Response) {
  try {
    const ip = getReqIp(req);
    const limit = await rateGuard.checkRateGuardLimit(`agent:catalog:ip:${ip}`, 120, 3600_000);
    if (!limit.allowed) {
      const retrySec = Math.max(1, Math.ceil((limit.remainingMs || 3600_000) / 1000));
      res.setHeader("Retry-After", String(retrySec));
      return res.status(429).json({ error: "TOO_MANY_REQUESTS", message: "요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요." });
    }

    const { id } = req.params;
    const prods = await getPublishedProducts();
    const found = prods.find((p) => String(p.id) === String(id));
    if (!found || !isProductVisible(found)) {
      return res.status(404).json({ error: "product_not_found", message: "제품을 찾을 수 없습니다." });
    }

    res.setHeader("Cache-Control", "public, max-age=60");
    return res.status(200).json(toAgentProduct(found, getReqOrigin(req)));
  } catch (err) {
    captureServerError(err, { stage: "agentCatalog.productDetail" });
    return res.status(500).json({ error: "INTERNAL_SERVER_ERROR", message: "서버 오류가 발생했습니다." });
  }
}

export async function handleAgentQuotePost(req: Request, res: Response) {
  try {
    const ip = getReqIp(req);
    const limit = await rateGuard.checkRateGuardLimit(`agent:quote:ip:${ip}`, 60, 3600_000);
    if (!limit.allowed) {
      const retrySec = Math.max(1, Math.ceil((limit.remainingMs || 3600_000) / 1000));
      res.setHeader("Retry-After", String(retrySec));
      return res.status(429).json({ error: "TOO_MANY_REQUESTS", message: "요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요." });
    }

    const parsed = AgentQuoteInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "BAD_REQUEST",
        message: parsed.error.issues.map((i) => i.message).join(", "),
      });
    }

    const input = parsed.data;
    const prods = await getPublishedProducts();
    const product = prods.find((p) => String(p.id) === input.productId);
    if (!product || !isProductVisible(product)) {
      return res.status(404).json({ error: "product_not_found", message: "제품을 찾을 수 없습니다." });
    }

    const rules = await getPublicPricingRules();
    const quote = quoteForAgent(product, rules, {
      termMonths: input.termMonths,
      careType: input.careType,
    });

    if (!quote) {
      return res.status(400).json({
        error: "unsupported_term_or_care",
        message: "해당 약정 또는 관리 방식은 지원하지 않습니다.",
      });
    }

    return res.status(200).json(quote);
  } catch (err) {
    captureServerError(err, { stage: "agentCatalog.quote" });
    return res.status(500).json({ error: "INTERNAL_SERVER_ERROR", message: "서버 오류가 발생했습니다." });
  }
}

const wrap = (fn: (req: any, res: any, next: any) => Promise<unknown>) =>
  (req: any, res: any, next: any) => Promise.resolve(fn(req, res, next)).catch(next);

export function registerAgentCatalogRoutes(app: Express): void {
  app.get("/api/agent/products", wrap(handleAgentProductsGet));
  app.get("/api/agent/products/:id", wrap(handleAgentProductDetailGet));
  app.post("/api/agent/quote", wrap(handleAgentQuotePost));
}
