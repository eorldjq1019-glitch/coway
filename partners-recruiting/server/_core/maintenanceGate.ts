// 출처: customer-home/server/_core/maintenanceGate.ts 및 customer-home/server/db/featureFlags.ts
import type { Request, Response, NextFunction } from "express";
import { firestore } from "./firestore.js";

const SYSTEM_FEATURE_FLAGS = "system_feature_flags";

let cachedStatus = false;
let lastFetchedAt = 0;

export function _resetCacheForTesting(): void {
  cachedStatus = false;
  lastFetchedAt = 0;
}

export function isMaintenanceExempt(fullPath: string): boolean {
  if (fullPath === "/api/health" || fullPath === "/api/maintenance") return true;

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

    // 파트너스 tRPC 는 공개 프로시저뿐이라 허용 프로시저는 없음 — 전부 막힘
    return false;
  }

  return false;
}

export async function isEmergencyActive(): Promise<boolean> {
  const now = Date.now();
  if (now - lastFetchedAt < 30000 && lastFetchedAt > 0) {
    return cachedStatus;
  }

  let timer: NodeJS.Timeout | undefined;
  try {
    const fetchPromise = (async () => {
      const doc = await firestore.collection(SYSTEM_FEATURE_FLAGS).doc("emergency_killswitch").get();
      if (!doc.exists) return false;
      return Boolean(doc.data()?.isEnabled);
    })();

    const timeoutPromise = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), 1000);
    });

    const result = await Promise.race([fetchPromise, timeoutPromise]);
    if (result === null) {
      return false;
    }

    cachedStatus = result;
    lastFetchedAt = now;
    return cachedStatus;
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
