import type { Request, Response } from "express";
import { dsBootStatus } from "./boot.js";
import { getControlSource, type PartnersControlSource } from "./wiring.js";
import { getKeyReadiness } from "../_core/env.js";

export function buildDsHealthHandler(source: PartnersControlSource = getControlSource()) {
  return async (_req: Request, res: Response): Promise<void> => {
    let result;
    try {
      result = await source.get();
    } catch {
      result = { record: null, status: "unreadable" as const, source: "none" as const };
    }

    const boot = dsBootStatus({
      record: result.record,
      readError: result.status === "unreadable",
    });

    if (!boot.ok) {
      res.status(503).json({
        status: "not_ready",
        code: "DS_NOT_READY",
        keys: getKeyReadiness(),
      });
      return;
    }

    res.status(200).json({
      status: "ok",
      keys: getKeyReadiness(),
    });
  };
}
