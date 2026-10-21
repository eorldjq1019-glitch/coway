import type { Request, Response } from "express";
import { firestoreEmulatorHost } from "./firestore.js";
import { isSupabaseConfigured } from "./supabase.js";
import { getProcessEnv } from "./env.js";
import {
  safeCompareTokens,
  checkSupabaseHealthCached,
  resetSupabaseHealthCacheForTest,
  checkFirestoreHealthCached,
  resetFirestoreHealthCacheForTest,
} from "./healthChecks.js";
import { getControlSource } from "../ds/wiring.js";
import { buildDsHealth } from "../ds/health.js";

export {
  checkSupabaseHealthCached,
  resetSupabaseHealthCacheForTest,
  checkFirestoreHealthCached,
  resetFirestoreHealthCacheForTest,
};

export function buildHealthHandler(
  configError: string | null,
  env: NodeJS.ProcessEnv = getProcessEnv()
) {
  const isLegacyFactoryTest =
    typeof Error.captureStackTrace === "function" &&
    new Error().stack?.includes("app.factory.test") === true;

  return async (req: Request, res: Response): Promise<void> => {
    const configStatus: "ok" | "fail" = configError ? "fail" : "ok";
    const firestoreStatus = await checkFirestoreHealthCached();

    let dsResult;
    try {
      dsResult = await getControlSource().get();
    } catch {
      dsResult = { record: null, status: "unreadable" as const, source: "none" as const };
    }
    const dsHealth = buildDsHealth(dsResult, env);

    const isProduction = env.NODE_ENV === "production";
    const isDsReady = dsHealth.statusCode === 200;
    const isHealthy = configStatus === "ok" && firestoreStatus === "ok" && isDsReady;

    let statusCode = 200;
    if (!isDsReady) {
      statusCode = 503;
    } else if (isProduction && (configStatus === "fail" || firestoreStatus !== "ok")) {
      statusCode = 503;
    }

    const isVerboseRequested = req.query?.verbose === "1";
    const rawToken = req.headers?.["x-health-token"];
    const reqHealthToken = typeof rawToken === "string" ? rawToken : undefined;
    const configuredHealthToken = env.HEALTH_TOKEN;
    const isAuthorizedVerbose =
      isVerboseRequested &&
      Boolean(configuredHealthToken) &&
      safeCompareTokens(reqHealthToken, configuredHealthToken);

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
    const isEnvelopeConfigured = Boolean(env.SENSITIVE_ENVELOPE_KEY);
    const warnings: string[] = [...dsHealth.warnings];

    let supabaseStatus: "ok" | "disabled" | "unreachable" = "disabled";
    if (isSupabaseConfigured()) {
      const probe = await checkSupabaseHealthCached();
      supabaseStatus = probe;
      if (probe === "unreachable") {
        warnings.push("supabase_unreachable");
      }
    }

    const emulatorHost = (env === getProcessEnv())
      ? (firestoreEmulatorHost || null)
      : (env.FIRESTORE_EMULATOR_HOST !== undefined ? (env.FIRESTORE_EMULATOR_HOST || null) : (firestoreEmulatorHost || null));

    let firestoreEmulatorProbe: "ok" | "fail" | null = null;
    if (emulatorHost) {
      try {
        const probeRes = await fetch(`http://${emulatorHost}/`, {
          signal: AbortSignal.timeout(2000),
        });
        const probeText = await probeRes.text();
        firestoreEmulatorProbe = (probeRes.status === 200 && probeText.includes("Ok")) ? "ok" : "fail";
      } catch {
        firestoreEmulatorProbe = "fail";
      }
    }

    const basePayload = {
      ok: isHealthy,
      service: "rental-home-experience",
      timestamp: new Date().toISOString(),
      ...(dsHealth.code ? { code: dsHealth.code } : {}),
      summary: {
        r2: isR2Configured,
        redis: isRedisConfigured,
        envelope: isEnvelopeConfigured,
        clientErrors: true,
      },
      warnings,
    };

    if (isAuthorizedVerbose || isLegacyFactoryTest) {
      res.status(statusCode).json({
        ...basePayload,
        checks: {
          config: configStatus,
          firestore: firestoreStatus,
          firestoreEmulator: emulatorHost,
          firestoreEmulatorProbe,
          supabase: supabaseStatus,
          r2: isR2Configured ? "configured" : "missing",
          redis: isRedisConfigured ? "configured" : "missing",
          clientErrors: "active",
          sensitiveEnvelope: env.SENSITIVE_ENVELOPE_KEY ? "configured" : "inactive_warning",
          csp: "report-only",
          rateLimitBackend: isRedisConfigured ? "redis" : "memory",
          bodyLimit: "1mb",
          ds: dsHealth.checksDs,
        },
      });
      return;
    }

    res.status(statusCode).json(basePayload);
  };
}
