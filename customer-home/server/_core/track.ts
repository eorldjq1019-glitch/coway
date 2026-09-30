import type { Request, Response } from "express";
import crypto from "node:crypto";
import { AnalyticsBatchSchema, hasPiiKeys } from "../../shared/analytics.js";
import { ymdKst } from "../../shared/kst.js";
export { ymdKst };
import { saveAnalyticsBatch } from "../db/analyticsEvents.js";
import { ENV } from "./env.js";
import { TRPCError } from "@trpc/server";
import { assertRateLimit } from "../rateLimit.js";

const MAX_BODY_BYTES = 32 * 1024; // 32KB

export function classifyUserAgent(ua: string | undefined): "mobile" | "desktop" | "bot" {
  if (!ua) return "desktop";
  const lower = ua.toLowerCase();
  if (lower.includes("bot") || lower.includes("spider") || lower.includes("crawl") || lower.includes("googlebot")) {
    return "bot";
  }
  if (lower.includes("mobile") || lower.includes("android") || lower.includes("iphone") || lower.includes("ipad")) {
    return "mobile";
  }
  return "desktop";
}

export function hashIp(ip: string | undefined, date?: Date): string {
  const raw = (ip || "127.0.0.1").split(",")[0].trim();
  const secret = ENV.ipHashSecret || "dev-only-fallback-ip-hash-secret-32-chars";
  const key = secret + ymdKst(date);
  return crypto.createHmac("sha256", key).update(raw).digest("hex");
}

export async function handleTrackRequest(req: Request, res: Response): Promise<void> {
  const xff = req.headers["x-forwarded-for"];
  const rawIp = typeof xff === "string" ? xff.split(",")[0].trim() : (Array.isArray(xff) ? xff[0].split(",")[0].trim() : req.socket.remoteAddress);
  const ip = rawIp || "127.0.0.1";
  try {
    await assertRateLimit(`track:${ip}`, { maxRequests: 60, windowMs: 60_000 });
  } catch (err: any) {
    if ((err instanceof TRPCError && err.code === "TOO_MANY_REQUESTS") || err?.code === "TOO_MANY_REQUESTS") {
      res.status(429).json({ error: "TOO_MANY_REQUESTS" });
      return;
    }
  }

  try {
    // 1. Check body size limit (32KB)
    const rawBody = JSON.stringify(req.body || {});
    if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
      res.status(413).json({ error: "BAD_REQUEST" });
      return;
    }

    // 2. Validate with Zod schema (Max 50 events)
    const parseRes = AnalyticsBatchSchema.safeParse(req.body);
    if (!parseRes.success) {
      res.status(400).json({ error: "BAD_REQUEST" });
      return;
    }

    const batch = parseRes.data;

    // 3. Reject if any event contains forbidden PII
    for (const evt of batch.events) {
      if (hasPiiKeys(evt.props)) {
        res.status(400).json({ error: "BAD_REQUEST" });
        return;
      }
    }

    // 4. Meta extraction
    const ua = req.headers["user-agent"] as string | undefined;
    const clientIp = (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress;
    const meta = {
      uaClass: classifyUserAgent(ua),
      ipHash: hashIp(clientIp),
    };

    // 5. Store events
    const result = await saveAnalyticsBatch(batch, meta);
    res.status(200).json({ success: true, count: result.count, storage: result.storage });
  } catch (_err) {
    res.status(500).json({ error: "BAD_REQUEST" });
  }
}
