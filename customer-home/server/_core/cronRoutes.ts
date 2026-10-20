import type { Express, Request, Response } from "express";
import crypto from "node:crypto";
import { ENV } from "./env.js";
import { runLeadRetentionPurge, purgeAuditLogs } from "../db/retention.js";
import { runDuePublications } from "./scheduledTick.js";
import { cleanupStaleSensitiveEnvelopes } from "../db/sensitiveEnvelopes.js";
import { retrySyncFailures } from "../db/syncFailures.js";
import { runDailyAggregation } from "../db/dailyAggregation.js";
import { ymdKst, startOfDayKst } from "../../shared/kst.js";
import { captureServerError } from "./monitoring.js";

export function verifyCronAuth(req: Request, res: Response): boolean {
  const secret = ENV.cronSecret;
  if (!secret) {
    res.status(503).json({ error: "CRON_SECRET_UNSET", message: "CRON_SECRET is not configured on server" });
    return false;
  }
  const authHeader = req.headers["authorization"] ?? "";
  const token = typeof authHeader === "string" && authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) { res.status(401).json({ error: "UNAUTHORIZED", message: "Missing Bearer token" }); return false; }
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
    try { res.json({ ok: true, result: await runLeadRetentionPurge() }); }
    catch (e) { await captureServerError(e, { stage: "cron.retention-purge" }); res.status(500).json({ error: "INTERNAL_ERROR" }); }
  });

  app.all("/api/cron/run-publications", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try { res.json({ ok: true, result: await runDuePublications(), pricing: await (await import("../db/pricingSchedule.js")).applyScheduledPricing().catch(() => ({ error: true })), offHours: await (await import("../db/offHoursAssign.js")).assignPendingOffHours().catch(() => ({ error: true })), partnerAutoIssue: await (await import("../db/partnerAutoIssue.js")).autoIssuePendingPartners({ now: new Date() }).catch((e) => (captureServerError(e, { stage: "cron.partnerAutoIssue" }), { error: true })) }); }
    catch (e) { await captureServerError(e, { stage: "cron.run-publications" }); res.status(500).json({ error: "INTERNAL_ERROR" }); }
  });

  app.all("/api/cron/purge-envelopes", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try { res.json({ ok: true, purgedCount: await cleanupStaleSensitiveEnvelopes() }); }
    catch (e) { await captureServerError(e, { stage: "cron.purge-envelopes" }); res.status(500).json({ error: "INTERNAL_ERROR" }); }
  });

  app.all("/api/cron/retry-sync", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try { res.json({ ok: true, result: await retrySyncFailures(50) }); }
    catch (e) { await captureServerError(e, { stage: "cron.retry-sync" }); res.status(500).json({ error: "INTERNAL_ERROR" }); }
  });

  app.all("/api/cron/purge-audit-logs", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const result: any = await purgeAuditLogs();
      const deletedCount = typeof result === "number" ? result : (typeof result?.deleted === "number" ? result.deleted : 0);
      res.json({ ok: true, deletedCount });
    }
    catch (e) { await captureServerError(e, { stage: "cron.purge-audit-logs" }); res.status(500).json({ error: "INTERNAL_ERROR" }); }
  });

  app.all("/api/cron/nightly", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    const nightlyStartMs = Date.now(), steps: Array<{ step: string; ok: boolean; count?: number; ms: number }> = [];

    const runStep = async (step: string, fn: () => Promise<number | void | unknown>) => {
      const t0 = Date.now();
      try {
        const val = await fn();
        const count = typeof val === "number" ? val : (typeof (val as any)?.deleted === "number" ? (val as any).deleted : (typeof (val as any)?.processedCount === "number" ? (val as any).processedCount : (typeof (val as any)?.expiredCount === "number" ? (val as any).expiredCount : (typeof (val as any)?.succeeded === "number" ? (val as any).succeeded : (Array.isArray((val as any)?.processed) ? (val as any).processed.length : undefined)))));
        steps.push({ step, ok: true, count, ms: Date.now() - t0 });
      } catch (err) {
        await captureServerError(err, { stage: `cron.nightly.${step}` });
        steps.push({ step, ok: false, ms: Date.now() - t0 });
      }
    };

    // retention-purge -> purge-envelopes -> purge-audit-logs -> purge-client-errors -> purge-analytics-events -> expire-agent-pending -> aggregate-daily -> scale-thresholds -> run-publications -> retry-sync -> purge-hq-reports
    await runStep("retention-purge", () => runLeadRetentionPurge());
    await runStep("purge-envelopes", () => cleanupStaleSensitiveEnvelopes());
    await runStep("purge-audit-logs", () => purgeAuditLogs());
    await runStep("purge-client-errors", async () => (await import("../db/clientErrors.js")).purgeClientErrors());
    await runStep("purge-analytics-events", async () => (await import("../db/analyticsEvents.js")).purgeExpiredAnalyticsEvents());
    await runStep("expire-agent-pending", async () => (await import("../db/agentIntake.js")).expireUnconfirmedAgentIntakes());
    await runStep("aggregate-daily", async () => { await runDailyAggregation(ymdKst(new Date(startOfDayKst().getTime() - 86400000))); await runDailyAggregation(); });
    await runStep("scale-thresholds", async () => (await import("../db/scaleThresholds.js")).runScaleThresholdChecks());
    await runStep("run-publications", () => runDuePublications());
    await runStep("retry-sync", () => retrySyncFailures(50));
    await runStep("purge-hq-reports", async () => {
      const c = await (await import("../storage.js")).storageDeleteStale("hq-reports/", 24 * 60 * 60 * 1000);
      await (await import("../db/hqReportBlob.js")).purgeExpiredHqReportBlobs(new Date());
      return c;
    });
    await runStep("capacity-check", async () => (await import("../capacity/capacityAlerts.js")).runCapacityCheck(nightlyStartMs));

    const hasFailure = steps.some((s) => !s.ok);
    if (hasFailure) {
      res.status(500).json({ ok: false, error: "Step failure", steps });
      return;
    }
    res.json({ ok: true, steps });
  });

  app.all("/api/cron/purge-client-errors", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const { purgeClientErrors } = await import("../db/clientErrors.js");
      res.json({ ok: true, count: await purgeClientErrors() });
    } catch (e) {
      await captureServerError(e, { stage: "cron.purge-client-errors" });
      res.status(500).json({ error: "INTERNAL_ERROR" });
    }
  });

  app.all("/api/cron/purge-hq-reports", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const { storageDeleteStale } = await import("../storage.js");
      const { purgeExpiredHqReportBlobs } = await import("../db/hqReportBlob.js");
      const count = await storageDeleteStale("hq-reports/", 24 * 60 * 60 * 1000);
      const blobsDeleted = await purgeExpiredHqReportBlobs(new Date());
      res.json({ ok: true, count, blobsDeleted });
    } catch (e) {
      await captureServerError(e, { stage: "cron.purge-hq-reports" });
      res.status(500).json({ error: "INTERNAL_ERROR" });
    }
  });

  app.all("/api/cron/expire-agent-pending", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const { expireUnconfirmedAgentIntakes } = await import("../db/agentIntake.js");
      res.json({ ok: true, result: await expireUnconfirmedAgentIntakes() });
    } catch (e) {
      await captureServerError(e, { stage: "cron.expire-agent-pending" });
      res.status(500).json({ error: "INTERNAL_ERROR" });
    }
  });

  app.all("/api/cron/aggregate-daily", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const targetDate = typeof req.query.date === "string" ? req.query.date : undefined;
      res.json({ ok: true, result: await runDailyAggregation(targetDate) });
    } catch (e) {
      await captureServerError(e, { stage: "cron.aggregate-daily" });
      res.status(500).json({ error: "INTERNAL_ERROR" });
    }
  });

  app.all("/api/cron/scale-thresholds", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const { runScaleThresholdChecks } = await import("../db/scaleThresholds.js");
      const targetMonth = typeof req.query.month === "string" ? req.query.month : undefined;
      res.json({ ok: true, result: await runScaleThresholdChecks(targetMonth) });
    } catch (e) {
      await captureServerError(e, { stage: "cron.scale-thresholds" });
      res.status(500).json({ error: "INTERNAL_ERROR" });
    }
  });

  app.get("/api/hq-report/:token", async (req: Request, res: Response) => {
    let u: any;
    try {
      const { resolveFirebaseUser } = await import("./firebaseAuth.js");
      u = await resolveFirebaseUser(req);
      if (!u || !["president", "super_admin"].includes(u.role)) {
        res.status(403).json({ error: "FORBIDDEN", message: "대표/총괄 관리자만 접근 가능합니다." });
        return;
      }
    } catch {
      res.status(403).json({ error: "FORBIDDEN", message: "인증에 실패했습니다." });
      return;
    }
    const token = req.params.token;
    const { consumeToken } = await import("../routers/hqReportExport.js");
    const data = await consumeToken(token);
    if (!data) {
      res.status(404).json({ error: "NOT_FOUND", message: "유효하지 않거나 이미 사용된 1회용 토큰입니다." });
      return;
    }
    const { createAuditLog } = await import("../db/admin.users.js");
    await createAuditLog({
      action: "intake.hq_report_download", actorId: u.openId ?? u.id, actorEmail: u.email ?? null,
      entityType: "hq_report", entityId: token.slice(0, 8),
      afterJson: { tokenPrefix: token.slice(0, 8), filename: data.filename },
    }).catch(async (err) => { await captureServerError(err, { stage: "hq_report.download.audit" }); });
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(data.filename)}"`);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    if (data.buffer) res.send(data.buffer);
    else if (data.stream) data.stream.pipe(res);
    else res.status(404).json({ error: "NOT_FOUND", message: "파일 내용이 없습니다." });
  });
}
