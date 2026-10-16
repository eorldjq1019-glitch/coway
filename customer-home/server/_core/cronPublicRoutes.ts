import type { Express, Request, Response } from "express";
import { verifyCronAuth } from "./cronRoutes.js";
import { captureServerError } from "./monitoring.js";
import { refreshAllPublic } from "../db/publicRefresh.js";

export function registerCronPublicRoutes(app: Express): void {
  app.all("/api/cron/refresh-public", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const result = await refreshAllPublic();
      const allKeysOk = Object.values(result.keys).every((k) => k.ok);
      const ok = allKeysOk && result.catalog;
      res.json({ ok, ...result });
    } catch (e) {
      await captureServerError(e, { stage: "cron.refresh-public" });
      res.status(500).json({ ok: false, error: "INTERNAL_ERROR" });
    }
  });
}
