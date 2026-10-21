import type { Request, Response, NextFunction } from "express";
import { listFeatureFlags } from "../db/featureFlags.js";

const ALLOWED_TRPC_EXACT = new Set([
  "featureFlags.publicFlags",
  "featureFlags.list",
  "featureFlags.toggle",
]);

function isProcedureAllowed(name: string): boolean {
  if (ALLOWED_TRPC_EXACT.has(name)) return true;
  if (name.startsWith("auth.")) return true;
  return false;
}

export function isMaintenanceExempt(fullPath: string): boolean {
  if (fullPath === "/api/health") return true;
  if (fullPath === "/api/oauth" || fullPath.startsWith("/api/oauth/")) return true;

  if (fullPath.startsWith("/api/trpc")) {
    const rawRest = fullPath.slice("/api/trpc".length).replace(/^\//, "");
    if (!rawRest) return false;

    let decoded: string;
    try {
      decoded = decodeURIComponent(rawRest);
    } catch {
      return false;
    }

    const procedures = decoded.split(",");
    if (procedures.length === 0) return false;

    return procedures.every(
      (p) => Boolean(p) && !/[/%\s]/.test(p) && isProcedureAllowed(p)
    );
  }

  return false;
}

async function isEmergencyActive(): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  try {
    const timeoutPromise = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), 1000);
    });
    const result = await Promise.race([listFeatureFlags(), timeoutPromise]);
    if (!result) return false;
    const flag = result.find((f) => f.key === "emergency_killswitch");
    return Boolean(flag?.isEnabled);
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function maintenanceGate(req: Request, res: Response, next: NextFunction) {
  const fullPath = (req.originalUrl || req.url || "").split("?")[0];
  if (!fullPath.startsWith("/api")) {
    return next();
  }

  const active = await isEmergencyActive();
  if (!active) {
    return next();
  }

  if (isMaintenanceExempt(fullPath)) {
    return next();
  }

  return res.status(503).json({
    error: "MAINTENANCE",
    message: "현재 점검 중입니다. 잠시 후 다시 접속해 주세요.",
  });
}
