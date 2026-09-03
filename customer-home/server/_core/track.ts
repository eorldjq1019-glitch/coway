import type { Request, Response } from "express";
import crypto from "node:crypto";
import { AnalyticsBatchSchema, hasPiiKeys } from "../../shared/analytics.js";
import { saveAnalyticsBatch } from "../db/analyticsEvents.js";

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

export function hashIp(ip: string | undefined): string {
  const raw = (ip || "127.0.0.1").split(",")[0].trim();
  return crypto.createHash("sha256").update(raw + "_salt_coway").digest("hex");
}

export async function handleTrackRequest(req: Request, res: Response): Promise<void> {
  try {
    // 1. Check body size limit (32KB)
    const rawBody = JSON.stringify(req.body || {});
    if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
      res.status(413).json({ error: "Payload Too Large (Max 32KB)" });
      return;
    }

    // 2. Validate with Zod schema (Max 50 events)
    const parseRes = AnalyticsBatchSchema.safeParse(req.body);
    if (!parseRes.success) {
      res.status(400).json({ error: "Invalid analytics payload", details: parseRes.error.format() });
      return;
    }

    const batch = parseRes.data;

    // 3. Reject if any event contains forbidden PII
    for (const evt of batch.events) {
      if (hasPiiKeys(evt.props)) {
        res.status(400).json({ error: "PII forbidden in analytics props" });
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
  } catch (err: any) {
    res.status(500).json({ error: "Failed to process analytics", message: err?.message || String(err) });
  }
}
