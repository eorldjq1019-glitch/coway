import type { Request, Response } from "express";
import crypto from "node:crypto";
import { AnalyticsBatchSchema, hasPiiKeys } from "../../shared/analytics.js";
import { saveAnalyticsBatch } from "../db/analyticsEvents.js";
import { ENV } from "./env.js";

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

export function ymdKst(date = new Date()): string {
  const kstOffset = 9 * 60; // UTC+9 in minutes
  const utc = date.getTime() + date.getTimezoneOffset() * 60000;
  const kstDate = new Date(utc + kstOffset * 60000);
  const y = kstDate.getFullYear();
  const m = String(kstDate.getMonth() + 1).padStart(2, "0");
  const d = String(kstDate.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function hashIp(ip: string | undefined, date?: Date): string {
  const raw = (ip || "127.0.0.1").split(",")[0].trim();
  const secret = process.env.IP_HASH_SECRET || ENV.ipHashSecret || "dev_fallback_ip_hash_secret_32_characters";
  const key = secret + ymdKst(date);
  return crypto.createHmac("sha256", key).update(raw).digest("hex");
}

export async function handleTrackRequest(req: Request, res: Response): Promise<void> {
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
