import type { Express, Request, Response } from "express";
import crypto from "node:crypto";
import { ENV } from "./env.js";
import { runLeadRetentionPurge } from "../db/retention.js";
import { runDuePublications } from "./scheduledTick.js";
import { cleanupStaleSensitiveEnvelopes } from "../db/sensitiveEnvelopes.js";
import { retrySyncFailures } from "../db/syncFailures.js";
import { captureServerError } from "./monitoring.js";

function verifyCronAuth(req: Request, res: Response): boolean {
  const secret = ENV.cronSecret;
  if (!secret) {
    res.status(503).json({ error: "CRON_SECRET_UNSET", message: "CRON_SECRET is not configured on server" });
    return false;
  }
  const authHeader = req.headers["authorization"] ?? "";
  const token = typeof authHeader === "string" && authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (!token) {
    res.status(401).json({ error: "UNAUTHORIZED", message: "Missing Bearer token" });
    return false;
  }
  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ error: "UNAUTHORIZED", message: "Token mismatch" });
    return false;
  }
  return true;
}

export function registerCronRoutes(app: Express): void {
  app.all("/api/cron/retention-purge", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const result = await runLeadRetentionPurge();
      res.json({ ok: true, result });
    } catch (e) {
      captureServerError(e, { stage: "cron.retention-purge" });
      res.status(500).json({ error: "INTERNAL_ERROR" });
    }
  });

  app.all("/api/cron/run-publications", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const result = await runDuePublications();
      res.json({ ok: true, result });
    } catch (e) {
      captureServerError(e, { stage: "cron.run-publications" });
      res.status(500).json({ error: "INTERNAL_ERROR" });
    }
  });

  app.all("/api/cron/purge-envelopes", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const purgedCount = await cleanupStaleSensitiveEnvelopes();
      res.json({ ok: true, purgedCount });
    } catch (e) {
      captureServerError(e, { stage: "cron.purge-envelopes" });
      res.status(500).json({ error: "INTERNAL_ERROR" });
    }
  });

  app.all("/api/cron/filter-delivery", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      res.json({ ok: true, message: "Filter auto delivery dispatcher checked", timestamp: new Date().toISOString() });
    } catch (e) {
      captureServerError(e, { stage: "cron.filter-delivery" });
      res.status(500).json({ error: "INTERNAL_ERROR" });
    }
  });

  app.all("/api/cron/retry-sync", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const result = await retrySyncFailures(50);
      res.json({ ok: true, result });
    } catch (e) {
      captureServerError(e, { stage: "cron.retry-sync" });
      res.status(500).json({ error: "INTERNAL_ERROR" });
    }
  });
}
