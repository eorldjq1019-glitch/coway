import type { Express, Request, Response } from "express";
import { verifyCronAuth } from "./cronRoutes.js";
import { captureServerError } from "./monitoring.js";
import { replayPendingLeads } from "../db/failoverReplay.js";
import { reconcileConsultationMirror, checkSupabaseCanary, purgeExpiredFailoverLeads } from "../db/backupReconcile.js";

export function registerCronBackupRoutes(app: Express): void {
  app.all("/api/cron/replay-failover", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const result = await replayPendingLeads({ limit: 50 });
      let vault: any = null;
      try {
        const { backfillLeadVault } = await import("../db/leadVault.js");
        vault = await backfillLeadVault({ max: 50 });
      } catch (err) {
        await captureServerError(err, { stage: "cron.replay-failover.vault" });
        vault = { error: "VAULT_BACKFILL_FAILED" };
      }
      res.json({ ok: true, ...result, vault });
    } catch (e) {
      await captureServerError(e, { stage: "cron.replay-failover" });
      res.status(500).json({ error: "INTERNAL_ERROR" });
    }
  });

  app.all("/api/cron/reconcile-backups", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const canary = await checkSupabaseCanary();
      if (!canary.ok) {
        res.status(500).json({ ok: false, error: "CANARY_CHECK_FAILED" });
        return;
      }
      const reconcile = await reconcileConsultationMirror({ days: 3, max: 500 });
      const purge = await purgeExpiredFailoverLeads();
      let vaultSweep: any = null;
      try {
        const { backfillLeadVault } = await import("../db/leadVault.js");
        vaultSweep = await backfillLeadVault({ max: 100, sinceMs: 3 * 24 * 3600 * 1000 });
      } catch (err) {
        await captureServerError(err, { stage: "cron.reconcile-backups.vaultSweep" });
        vaultSweep = { error: "VAULT_BACKFILL_FAILED" };
      }
      res.json({ ok: true, reconcile, purge, canary: true, vaultSweep });
    } catch (e) {
      await captureServerError(e, { stage: "cron.reconcile-backups" });
      res.status(500).json({ error: "INTERNAL_ERROR" });
    }
  });
}
