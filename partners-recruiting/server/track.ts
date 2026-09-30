import type { Request, Response } from "express";
import crypto from "node:crypto";
import { TRPCError } from "@trpc/server";
import { assertRateLimit } from "./rateLimit.js";

const MAX_BYTES = 32 * 1024;
const PII_KEYS = ["phone", "tel", "email", "name", "customername", "ssn", "password"];

function hasPii(obj: unknown): boolean {
  if (!obj || typeof obj !== "object") return false;
  for (const k of Object.keys(obj)) {
    if (PII_KEYS.some((p) => k.toLowerCase().includes(p))) return true;
    const v = (obj as Record<string, unknown>)[k];
    if (v && typeof v === "object" && hasPii(v)) return true;
  }
  return false;
}

export function classifyUserAgent(ua: string | undefined): "mobile" | "desktop" | "bot" {
  if (!ua) return "desktop";
  const lower = ua.toLowerCase();
  if (lower.includes("bot") || lower.includes("spider") || lower.includes("crawl")) return "bot";
  if (lower.includes("mobile") || lower.includes("android") || lower.includes("iphone")) return "mobile";
  return "desktop";
}

export async function handlePartnersTrack(req: Request, res: Response): Promise<void> {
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
    const raw = JSON.stringify(req.body || {});
    if (Buffer.byteLength(raw, "utf8") > MAX_BYTES) {
      res.status(413).json({ error: "Payload Too Large (Max 32KB)" });
      return;
    }

    const { sid, events } = req.body || {};
    if (!sid || !Array.isArray(events) || events.length === 0 || events.length > 50) {
      res.status(400).json({ error: "Invalid analytics batch" });
      return;
    }

    for (const e of events) {
      if (hasPii(e.props)) {
        res.status(400).json({ error: "PII forbidden in analytics props" });
        return;
      }
    }

    const clientIp = (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1";
    const ipHash = crypto.createHash("sha256").update(clientIp + "_salt_coway").digest("hex");
    const uaClass = classifyUserAgent(req.headers["user-agent"]);

    const records = events.map((e: any) => ({
      app: "partners",
      sid,
      ts: e.ts || Date.now(),
      type: e.type || "page_view",
      name: e.name || "event",
      props: e.props || {},
      ua_class: uaClass,
      ip_hash: ipHash,
    }));

    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && supabaseKey) {
      await fetch(`${supabaseUrl}/rest/v1/analytics_events`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          Prefer: "return=minimal",
        },
        body: JSON.stringify(records),
      }).catch(() => {});
    }

    res.status(200).json({ success: true, count: records.length });
  } catch (_err: any) {
    res.status(500).json({ error: "Analytics error" });
  }
}
