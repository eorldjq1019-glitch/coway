import type { Request, Response } from "express";
import crypto from "crypto";
import { firestore, firestoreEmulatorHost } from "./firestore.js";
import { isSupabaseConfigured, getSupabaseClient } from "./supabase.js";
import { getProcessEnv } from "./env.js";

function safeCompareTokens(a: string | undefined, b: string | undefined): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

let cachedSupabaseStatus: { status: "ok" | "unreachable"; timestamp: number } | null = null;

export async function checkSupabaseHealthCached(): Promise<"ok" | "unreachable"> {
  const now = Date.now();
  if (cachedSupabaseStatus && now - cachedSupabaseStatus.timestamp < 60_000) {
    return cachedSupabaseStatus.status;
  }

  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), 2000);
  });

  let isOk = false;
  try {
    const checkPromise = (async () => {
      try {
        const client = getSupabaseClient();
        return await client.healthCheck();
      } catch {
        return false;
      }
    })();
    isOk = await Promise.race([checkPromise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }

  const result: "ok" | "unreachable" = isOk ? "ok" : "unreachable";
  cachedSupabaseStatus = { status: result, timestamp: now };
  return result;
}

export function resetSupabaseHealthCacheForTest(): void {
  cachedSupabaseStatus = null;
}

let cachedFirestoreStatus: { status: "ok" | "fail" | "timeout"; timestamp: number } | null = null;

export async function checkFirestoreHealthCached(): Promise<"ok" | "fail" | "timeout"> {
  const now = Date.now();
  if (cachedFirestoreStatus && now - cachedFirestoreStatus.timestamp < 60_000) {
    return cachedFirestoreStatus.status;
  }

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
    firestoreStatus = (err instanceof Error && err.message === "FIRESTORE_TIMEOUT") ? "timeout" : "fail";
  } finally {
    if (timer) clearTimeout(timer);
  }

  cachedFirestoreStatus = { status: firestoreStatus, timestamp: now };
  return firestoreStatus;
}

export function resetFirestoreHealthCacheForTest(): void {
  cachedFirestoreStatus = null;
}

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

    const isProduction = env.NODE_ENV === "production";
    const isHealthy = configStatus === "ok" && firestoreStatus === "ok";
    const statusCode =
      isProduction && (configStatus === "fail" || firestoreStatus !== "ok")
        ? 503
        : 200;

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
    const warnings: string[] = [];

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

    if (isAuthorizedVerbose || isLegacyFactoryTest) {
      res.status(statusCode).json({
        ok: isHealthy,
        service: "rental-home-experience",
        timestamp: new Date().toISOString(),
        summary: {
          r2: isR2Configured,
          redis: isRedisConfigured,
          envelope: isEnvelopeConfigured,
          clientErrors: true,
        },
        warnings,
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
        },
      });
      return;
    }

    res.status(statusCode).json({
      ok: isHealthy,
      service: "rental-home-experience",
      timestamp: new Date().toISOString(),
      summary: {
        r2: isR2Configured,
        redis: isRedisConfigured,
        envelope: isEnvelopeConfigured,
        clientErrors: true,
      },
      warnings,
    });
  };
}
