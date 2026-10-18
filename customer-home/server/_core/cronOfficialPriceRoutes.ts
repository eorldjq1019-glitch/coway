// customer-home/server/_core/cronOfficialPriceRoutes.ts
import type { Express, Request, Response } from "express";
import { verifyCronAuth } from "./cronRoutes.js";
import { captureServerError } from "./monitoring.js";
import { runOfficialPriceCycle } from "../officialPrice/runCycle.js";

export function registerCronOfficialPriceRoutes(app: Express): void {
  app.all("/api/cron/official-prices", async (req: Request, res: Response) => {
    if (!verifyCronAuth(req, res)) return;
    try {
      const result = await runOfficialPriceCycle();
      if (result?.error) {
        await captureServerError(new Error(String(result.error)), {
          stage: "cron.official-prices",
        });
        res.status(500).json({ ok: false, ...result });
        return;
      }
      res.status(200).json({ ok: true, ...result });
    } catch (e: any) {
      await captureServerError(e, { stage: "cron.official-prices" });
      res.status(500).json({ ok: false, error: "INTERNAL_ERROR" });
    }
  });
}
