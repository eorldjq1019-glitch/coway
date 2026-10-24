import type { Request, Response, NextFunction } from "express";
import { listFeatureFlagsWithState } from "../db/featureFlags.js";

const ALLOWED_TRPC_EXACT = new Set([
  "featureFlags.publicFlags",
  "featureFlags.list",
  "featureFlags.toggle",
]);

const SENSITIVE_PROCEDURES = new Set([
  "consultationsExport.exportCsv",
  "intake.storeSensitive",
  "intake.revealSensitive",
  "intake.getPacket",
  "partnerPortal.uploadDoc",
  "partnerPortal.docs",
  "partnerPortal.getBankAccount",
  "partnerPortal.saveBankAccount",
  "partnerPortal.reviewStatus",
  "partnerAdmin.revealBankAccount",
  "partnerAdmin.bankAccountView",
  "partnerAdmin.contractView",
  "partnerAdmin.partnerDocsView",
  "partnerAdmin.reviewPartnerDoc",
  "partnerAdmin.setContract",
  "partnerAdmin.exportSettlementCsv",
  "settlementExport.exportRange",
  "hqReportExport.create",
  "marketingConsents.exportCsv",
  "auditLogs.exportCsv",
  "smsSend.preview",
  "smsSend.send",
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

function hasSensitiveProcedure(fullPath: string): boolean {
  if (!fullPath.startsWith("/api/trpc")) {
    return false;
  }
  const rawRest = fullPath.slice("/api/trpc".length).replace(/^\//, "");
  if (!rawRest) return false;

  let decoded = rawRest;
  try {
    decoded = decodeURIComponent(rawRest);
  } catch {
    decoded = rawRest;
  }

  const procedures = decoded.split(/[,]|%2[cC]/);
  return procedures.some((p) => SENSITIVE_PROCEDURES.has(p.trim()));
}

type EmergencyState = "active" | "inactive" | "unknown";

async function getEmergencyState(): Promise<EmergencyState> {
  let timer: NodeJS.Timeout | undefined;
  try {
    const timeoutPromise = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), 1000);
    });
    const result = await Promise.race([listFeatureFlagsWithState(), timeoutPromise]);
    if (!result) return "unknown";
    if (result.state === "failed") return "unknown";
    const flag = result.flags.find((f) => f.key === "emergency_killswitch");
    return flag?.isEnabled ? "active" : "inactive";
  } catch {
    return "unknown";
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function maintenanceGate(req: Request, res: Response, next: NextFunction) {
  const fullPath = (req.originalUrl || req.url || "").split("?")[0];
  if (!fullPath.startsWith("/api")) {
    return next();
  }

  if (fullPath === "/api/health") {
    return next();
  }

  const state = await getEmergencyState();

  if (state === "unknown") {
    if (hasSensitiveProcedure(fullPath)) {
      return res.status(503).json({ error: "MAINTENANCE_UNKNOWN" });
    }
    return next();
  }

  if (state === "inactive") {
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
