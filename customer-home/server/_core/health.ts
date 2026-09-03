import type { Request, Response } from "express";
import { firestore } from "./firestore.js";

export function buildHealthHandler(
  configError: string | null,
  env: NodeJS.ProcessEnv = process.env
) {
  return async (_req: Request, res: Response): Promise<void> => {
    const configStatus: "ok" | "fail" = configError ? "fail" : "ok";

    let firestoreStatus: "ok" | "fail" | "timeout" = "fail";
    let timer: NodeJS.Timeout | undefined;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("FIRESTORE_TIMEOUT")), 2000);
      });
      await Promise.race([
        firestore.collection("systemConfigs").limit(1).get(),
        timeoutPromise,
      ]);
      firestoreStatus = "ok";
    } catch (err: unknown) {
      if (err instanceof Error && err.message === "FIRESTORE_TIMEOUT") {
        firestoreStatus = "timeout";
      } else {
        firestoreStatus = "fail";
      }
    } finally {
      if (timer) clearTimeout(timer);
    }

    const isR2Configured = Boolean(
      env.R2_ACCOUNT_ID &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_PUBLIC_URL
    );

    const isRedisConfigured = Boolean(
      env.UPSTASH_REDIS_REST_URL &&
      env.UPSTASH_REDIS_REST_TOKEN
    );

    const isProduction = env.NODE_ENV === "production";
    const isHealthy = configStatus === "ok" && firestoreStatus === "ok";
    const statusCode =
      isProduction && (configStatus === "fail" || firestoreStatus !== "ok")
        ? 503
        : 200;

    res.status(statusCode).json({
      ok: isHealthy,
      service: "rental-home-experience",
      timestamp: new Date().toISOString(),
      checks: {
        config: configStatus,
        firestore: firestoreStatus,
        r2: isR2Configured ? "configured" : "missing",
        redis: isRedisConfigured ? "configured" : "missing",
        sensitiveEnvelope: env.SENSITIVE_ENVELOPE_KEY ? "configured" : "inactive_warning",
        csp: "report-only",
        rateLimitBackend: isRedisConfigured ? "redis" : "memory",
        bodyLimit: "1mb",
      },
    });
  };
}
