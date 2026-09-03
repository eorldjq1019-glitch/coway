export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  // Cloudflare R2 Storage
  r2AccountId: process.env.R2_ACCOUNT_ID ?? "",
  r2AccessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
  r2SecretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
  r2BucketName: process.env.R2_BUCKET_NAME ?? "coway-assets",
  r2PublicUrl: process.env.R2_PUBLIC_URL ?? "",
  // Supabase (PostgreSQL & Analytics)
  supabaseUrl: process.env.SUPABASE_URL ?? "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  supabaseAnonKey: process.env.VITE_SUPABASE_ANON_KEY ?? "",
  // Legacy Forge Fallback
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
};

export function validateCoreEnv(env: NodeJS.ProcessEnv = process.env): void {
  const isProduction = env.NODE_ENV === "production";

  if (isProduction) {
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

    const r2Keys = [
      "R2_ACCOUNT_ID",
      "R2_ACCESS_KEY_ID",
      "R2_SECRET_ACCESS_KEY",
      "R2_PUBLIC_URL",
    ] as const;
    for (const key of r2Keys) {
      if (!env[key]) {
        errors.push(`${key} is required for R2 storage in production.`);
      }
    }

    const upstashKeys = [
      "UPSTASH_REDIS_REST_URL",
      "UPSTASH_REDIS_REST_TOKEN",
    ] as const;
    for (const key of upstashKeys) {
      if (!env[key]) {
        errors.push(`${key} is required for UPSTASH distributed rate limiting in production.`);
      }
    }

    if (!env.OAUTH_SERVER_URL) {
      errors.push("OAUTH_SERVER_URL is required for OAuth authentication in production.");
    }

    if (errors.length > 0) {
      throw new Error(
        "[CONFIG] Production environment validation failed:\n" +
          errors.map((e) => `- ${e}`).join("\n")
      );
    }
  } else {
    if (!env.JWT_SECRET) {
      console.warn("[SECURITY WARN] JWT_SECRET is not set. Using dev fallback secret.");
    }
  }
}
