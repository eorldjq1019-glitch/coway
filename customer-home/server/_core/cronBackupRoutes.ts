import type { Express, Request, Response } from "express";
import { verifyCronAuth } from "./cronRoutes.js";
import { captureServerError } from "./monitoring.js";
import { replayPendingLeads } from "../db/failoverReplay.js";
import { reconcileConsultationMirror, writeSupabaseHeartbeat } from "../db/backupReconcile.js";

export function registerCronBackupRoutes(app: Express): void {
  app.all("/api/cron/replay-failover", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const result = await replayPendingLeads({ limit: 50 });
      res.json({ ok: true, ...result });
    } catch (e) {
      await captureServerError(e, { stage: "cron.replay-failover" });
      res.status(500).json({ error: "INTERNAL_ERROR" });
    }
  });

  app.all("/api/cron/reconcile-backups", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const reconcile = await reconcileConsultationMirror({ days: 3, max: 500 });
      const heartbeat = await writeSupabaseHeartbeat();
      const replay = await replayPendingLeads({ limit: 50 });
      res.json({ ok: true, reconcile, heartbeat, replay });
    } catch (e) {
      await captureServerError(e, { stage: "cron.reconcile-backups" });
      res.status(500).json({ error: "INTERNAL_ERROR" });
    }
  });
}
