import type { Express, Request, Response } from "express";
import { verifyCronAuth } from "./cronRoutes.js";
import { captureServerError } from "./monitoring.js";
import { refreshAllPublic } from "../db/publicRefresh.js";
import { registerCronOfficialPriceRoutes } from "./cronOfficialPriceRoutes.js";
import { handleVercelSpendWebhook } from "../capacity/vercelSpendWebhook.js";
import { handlePartnerContractWebhook } from "../partnerContract/contractWebhook.js";

export function registerCronPublicRoutes(app: Express): void {
  registerCronOfficialPriceRoutes(app);
  app.post("/api/webhooks/vercel-spend", (req, res) => { void handleVercelSpendWebhook(req, res); });
  app.post("/api/webhooks/partner-contract", (req, res) => { void handlePartnerContractWebhook(req, res); });
  app.all("/api/cron/refresh-public", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const result = await refreshAllPublic();
      const keyList = Object.values(result.keys);
      const allKeysOk = keyList.every((k) => k.ok);
      const ok = allKeysOk && result.catalog;

      if (ok) {
        res.status(200).json({ ok: true, ...result });
        return;
      }

      const failedKeys = keyList.filter((k) => !k.ok);
      const catalogFailed = !result.catalog;
      const catalogBreaker = result.catalogReason === "breaker" || Boolean((result as any).degraded);

      const isBreakerOnly =
        (!catalogFailed || catalogBreaker) &&
        failedKeys.every((k) => k.reason === "breaker");

      if (isBreakerOnly) {
        res.status(200).json({ ok: false, degraded: true, ...result });
        return;
      }

      res.status(500).json({ ok: false, ...result });
    } catch (e) {
      await captureServerError(e, { stage: "cron.refresh-public" });
      res.status(500).json({ ok: false, error: "INTERNAL_ERROR" });
    }
  });
}
