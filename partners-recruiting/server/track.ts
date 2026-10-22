import type { Request, Response } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { assertRateLimit } from "./rateLimit.js";
import { firestore } from "./_core/firestore.js";
import { ANALYTICS_EVENTS } from "../shared/collections.js";

const EventSchema = z.object({
  type: z.enum([
    "page_view",
    "step",
    "scene_view",
    "portal_open",
    "cta_click",
    "section_view",
    "apply_start",
    "apply_submit",
    "dwell",
  ]),
  name: z.string().min(1).max(100).default("event"),
  ts: z.number().int().positive().default(Date.now),
  props: z.record(z.string(), z.unknown()).optional().default({}),
});

const BatchSchema = z.object({
  sid: z.string().min(8).max(128),
  events: z.array(EventSchema).min(1).max(50),
});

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

export function analyticsExpireAt(base: Date): Date {
  const d = new Date(base.getTime());
  d.setMonth(d.getMonth() + 13);
  return d;
}

export function classifyUserAgent(ua: string | undefined): "mobile" | "desktop" | "bot" {
  if (!ua) return "desktop";
  const lower = ua.toLowerCase();
  if (lower.includes("bot") || lower.includes("spider") || lower.includes("crawl")) return "bot";
  if (lower.includes("mobile") || lower.includes("android") || lower.includes("iphone")) return "mobile";
  return "desktop";
}

export const DEV_ONLY_IP_HASH_SECRET = "dev-only-fallback-ip-hash-secret-32-chars";

export function computeIpHash(clientIp: string): string {
  const secret = (process.env.IP_HASH_SECRET || "").trim();
  if (secret.length >= 32) {
    return crypto
      .createHmac("sha256", secret + new Date().toISOString().slice(0, 10))
      .update(clientIp)
      .digest("hex");
  }
  if (process.env.NODE_ENV === "production") {
    return "unconfigured";
  }
  return crypto
    .createHmac("sha256", DEV_ONLY_IP_HASH_SECRET + new Date().toISOString().slice(0, 10))
    .update(clientIp)
    .digest("hex");
}

export async function handlePartnersTrack(req: Request, res: Response): Promise<void> {
  const ip = (req.ip || "unknown").split(",")[0].trim();
  try {
    await assertRateLimit(`track:${ip}`, { maxRequests: 60, windowMs: 60_000 });
  } catch (err: any) {
    if ((err instanceof TRPCError && err.code === "TOO_MANY_REQUESTS") || err?.code === "TOO_MANY_REQUESTS") {
      res.status(429).json({ error: "TOO_MANY_REQUESTS" });
      return;
    }
    res.status(503).json({ error: "RATE_LIMIT_UNAVAILABLE" });
    return;
  }

  try {
    const raw = JSON.stringify(req.body || {});
    if (Buffer.byteLength(raw, "utf8") > MAX_BYTES) {
      res.status(413).json({ error: "Payload Too Large (Max 32KB)" });
      return;
    }

    const parsed = BatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid analytics batch" });
      return;
    }

    const { sid, events } = parsed.data;

    for (const e of events) {
      if (hasPii(e.props)) {
        res.status(400).json({ error: "PII forbidden in analytics props" });
        return;
      }
    }

    const clientIp = req.ip || req.socket.remoteAddress || "127.0.0.1";
    const ipHash = computeIpHash(clientIp);
    const uaClass = classifyUserAgent(req.headers["user-agent"]);

    const records = events.map((e) => ({
      app: "partners",
      sid,
      ts: e.ts,
      type: e.type,
      name: e.name,
      props: e.props,
      ua_class: uaClass,
      ip_hash: ipHash,
    }));

    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    let savedToSupabase = false;

    if (supabaseUrl && supabaseKey) {
      try {
        const resp = await fetch(`${supabaseUrl}/rest/v1/analytics_events`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
            Prefer: "return=minimal",
          },
          body: JSON.stringify(records),
        });
        if (resp.ok) {
          savedToSupabase = true;
        }
      } catch {
        // Fallback to Firestore
      }
    }

    if (!savedToSupabase) {
      try {
        const batchWriter = firestore.batch();
        const colRef = firestore.collection(ANALYTICS_EVENTS);
        for (const r of records) {
          const doc = colRef.doc();
          const createdAt = new Date();
          batchWriter.set(doc, {
            ...r,
            createdAt,
            expireAt: analyticsExpireAt(createdAt),
          });
        }
        await batchWriter.commit();
      } catch {
        console.error("[track] save failed");
      }
    }

    res.status(200).json({ success: true, count: records.length });
  } catch (_err: any) {
    res.status(500).json({ error: "Analytics error" });
  }
}
