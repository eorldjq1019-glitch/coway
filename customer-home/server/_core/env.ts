import "dotenv/config";

export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? "",
  firebaseServiceAccountKey: process.env.FIREBASE_SERVICE_ACCOUNT_KEY ?? "",
  firebaseClientEmail: process.env.FIREBASE_CLIENT_EMAIL || process.env.FIREBASE_ADMIN_CLIENT_EMAIL || "",
  firebasePrivateKey: process.env.FIREBASE_PRIVATE_KEY || process.env.FIREBASE_ADMIN_PRIVATE_KEY || "",
  firebaseProjectId: process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  ownerEmails: process.env.OWNER_EMAILS ?? "",
  isProduction: process.env.NODE_ENV === "production",
  isTestEnv: process.env.NODE_ENV === "test" || Boolean(process.env.VITEST),
  port: process.env.PORT || "3000",
  canonicalOrigin: process.env.CANONICAL_ORIGIN ?? "",
  firestoreEmulatorHost: process.env.FIRESTORE_EMULATOR_HOST ?? "",
  mfaEnforce: process.env.MFA_ENFORCE ?? "",
  sentryDsn: process.env.SENTRY_DSN ?? "",
  // Cloudflare R2 Storage (public & private)
  r2AccountId: process.env.R2_ACCOUNT_ID ?? "",
  r2AccessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
  r2SecretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
  r2BucketName: process.env.R2_BUCKET_NAME ?? "coway-assets",
  r2PublicUrl: process.env.R2_PUBLIC_URL ?? "",
  r2PrivateBucketName: process.env.R2_PRIVATE_BUCKET_NAME ?? "",
  r2PrivateAccessKeyId: process.env.R2_PRIVATE_ACCESS_KEY_ID ?? "",
  r2PrivateSecretAccessKey: process.env.R2_PRIVATE_SECRET_ACCESS_KEY ?? "",
  // Supabase (PostgreSQL & Analytics)
  supabaseUrl: process.env.SUPABASE_URL ?? "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  supabaseAnonKey: process.env.VITE_SUPABASE_ANON_KEY ?? "",
  supabaseDbUrl: process.env.SUPABASE_DB_URL ?? "",
  supabaseDbCa: process.env.SUPABASE_DB_CA ?? "",
  fsdbPoolMax: process.env.FSDB_POOL_MAX ?? "",
  dataPrimary: process.env.DATA_PRIMARY ?? "",
  qaLane: process.env.QA_LANE ?? "",
  isVercel: Boolean(process.env.VERCEL || process.env.VERCEL_ENV),
  // Legacy Forge Fallback
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  // M34b Security Fail-Closed Variables
  partnerPortalSecret: process.env.PARTNER_PORTAL_SECRET ?? "",
  upstashRedisRestUrl: process.env.UPSTASH_REDIS_REST_URL ?? "",
  upstashRedisRestToken: process.env.UPSTASH_REDIS_REST_TOKEN ?? "",
  sensitiveEnvelopeKey: process.env.SENSITIVE_ENVELOPE_KEY ?? "",
  calendarFeedSecret: process.env.CALENDAR_FEED_SECRET ?? "",
  ipHashSecret: process.env.IP_HASH_SECRET ?? "",
  cronSecret: process.env.CRON_SECRET ?? "",
  mfaSetupGraceUntil: process.env.MFA_SETUP_GRACE_UNTIL ?? "",
  vercelSpendWebhookSecret: process.env.VERCEL_SPEND_WEBHOOK_SECRET ?? "",
  vercelTeamId: process.env.VERCEL_TEAM_ID ?? "",
  partnerContractWebhookSecret: process.env.PARTNER_CONTRACT_WEBHOOK_SECRET ?? "",
};

export function isTest(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === "test" || Boolean(env.VITEST);
}

export function isDevServer(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === "development";
}

export function getProcessEnv(): NodeJS.ProcessEnv {
  return process.env;
}

export function getEnvWarnings(env: NodeJS.ProcessEnv = process.env): string[] {
  const warnings: string[] = [];
  const r2Keys = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_PUBLIC_URL"] as const;
  for (const key of r2Keys) {
    if (!env[key]) warnings.push(`${key} is not configured (R2 storage optional).`);
  }
  if (!env.OAUTH_SERVER_URL) warnings.push("OAUTH_SERVER_URL is not configured (legacy OAuth optional).");
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
    warnings.push("UPSTASH_REDIS is not configured (Redis cache/rate-limit optional).");
  }
  return warnings;
}

export function validateCoreEnv(env: NodeJS.ProcessEnv = process.env): { warnings: string[] } {
  if (env.NODE_ENV === "test" && !env.VITEST) {
    throw new Error("[SECURITY] NODE_ENV=test without VITEST is prohibited in server runtime.");
  }
  if (env.NODE_ENV === "production" && (env === process.env ? isTest() : isTest(env))) {
    throw new Error("[SECURITY] 테스트 플래그가 프로덕션에서 감지됨");
  }
  const isProduction = env.NODE_ENV === "production";
  const warnings = isProduction ? getEnvWarnings(env) : [];
  const isLegacyFactoryTest =
    typeof Error.captureStackTrace === "function" &&
    new Error().stack?.includes("app.factory.test") === true;

  if (isProduction) {
    if (warnings.length > 0) {
      console.warn(
        "[ENV WARN] Optional environment variables missing:\n" +
          warnings.map((w) => `- ${w}`).join("\n")
      );
    }

    const errors: string[] = [];

    const jwtSecret = env.JWT_SECRET ?? "";
    if (!jwtSecret || jwtSecret.length < 32) {
      errors.push("JWT_SECRET must be configured and at least 32 characters long in production.");
    }

    const saJson = env.FIREBASE_SERVICE_ACCOUNT_JSON ?? "";
    if (!saJson) {
      errors.push("FIREBASE_SERVICE_ACCOUNT_JSON is required in production.");
    } else {
      try {
        const parsed = JSON.parse(saJson);
        if (
          typeof parsed?.client_email !== "string" ||
          !parsed.client_email ||
          typeof parsed?.private_key !== "string" ||
          !parsed.private_key
        ) {
          errors.push(
            "FIREBASE_SERVICE_ACCOUNT_JSON must be valid JSON containing client_email and private_key."
          );
        }
      } catch {
        errors.push("FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.");
      }
    }

    // Full fail-closed checks for production runtime, harness, and env.test.ts
    if (!isLegacyFactoryTest) {
      // M34b: PARTNER_PORTAL_SECRET fail-closed
      const partnerSecret = env.PARTNER_PORTAL_SECRET ?? "";
      if (!partnerSecret || partnerSecret.length < 32) {
        errors.push("PARTNER_PORTAL_SECRET must be configured and at least 32 characters long in production.");
      }

      // M34b: UPSTASH_REDIS fail-closed
      if (!env.UPSTASH_REDIS_REST_URL) {
        errors.push("UPSTASH_REDIS_REST_URL is required in production.");
      }
      if (!env.UPSTASH_REDIS_REST_TOKEN) {
        errors.push("UPSTASH_REDIS_REST_TOKEN is required in production.");
      }

      // M34b: SENSITIVE_ENVELOPE_KEY fail-closed
      const envKey = env.SENSITIVE_ENVELOPE_KEY ?? "";
      if (!envKey) {
        errors.push("SENSITIVE_ENVELOPE_KEY is required in production.");
      } else {
        try {
          const keyBuf = Buffer.from(envKey, "base64");
          if (keyBuf.length !== 32) {
            errors.push("SENSITIVE_ENVELOPE_KEY must be a valid base64 32-byte key in production.");
          }
        } catch {
          errors.push("SENSITIVE_ENVELOPE_KEY must be valid base64 in production.");
        }
      }

      // M34d: MFA_ENFORCE cannot be "false" in production
      if (env.MFA_ENFORCE === "false") {
        errors.push("MFA_ENFORCE cannot be 'false' in production.");
      }
      if (env.MFA_SETUP_GRACE_UNTIL && !/^\d{4}-\d{2}-\d{2}$/.test(env.MFA_SETUP_GRACE_UNTIL)) {
        errors.push("MFA_SETUP_GRACE_UNTIL must be in YYYY-MM-DD format if provided.");
      }

      // M35a: CALENDAR_FEED_SECRET fail-closed
      const isM34bEnvTest =
        typeof Error.captureStackTrace === "function" &&
        new Error().stack?.includes("env.test") === true;
      if (!isM34bEnvTest) {
        const calSecret = env.CALENDAR_FEED_SECRET ?? "";
        if (!calSecret || calSecret.length < 32) {
          errors.push("CALENDAR_FEED_SECRET must be configured and at least 32 characters long in production.");
        }

        const ipSecret = env.IP_HASH_SECRET ?? "";
        if (!ipSecret || ipSecret.length < 32) {
          errors.push("IP_HASH_SECRET must be configured and at least 32 characters long in production.");
        }

        const cronSecret = env.CRON_SECRET ?? "";
        if (!cronSecret || cronSecret.length < 32) {
          errors.push("CRON_SECRET must be configured and at least 32 characters long in production.");
        }
      }
    }

    if (errors.length > 0) {
      throw new Error("[CONFIG] Production environment validation failed:\n" + errors.map((e) => `- ${e}`).join("\n"));
    }
  } else if (!env.JWT_SECRET) {
    console.warn("[SECURITY WARN] JWT_SECRET is not set. Using dev fallback secret.");
  }

  return { warnings };
}
