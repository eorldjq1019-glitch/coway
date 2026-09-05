export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? "",
  supabaseUrl: process.env.SUPABASE_URL ?? "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
};

export function validateCoreEnv() {
  if (ENV.isProduction) {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      throw new Error("[CONFIG] FIREBASE_SERVICE_ACCOUNT_JSON is required in production.");
    }
    if (!process.env.SUPABASE_URL) {
      throw new Error("[CONFIG] SUPABASE_URL is required in production.");
    }
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("[CONFIG] SUPABASE_SERVICE_ROLE_KEY is required in production.");
    }
    if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
      console.warn("[CONFIG WARN] UPSTASH_REDIS_REST_URL / TOKEN not set in production. In-memory rate limiting will be used (fail-open).");
    }
  } else {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON && !process.env.VITE_FIREBASE_PROJECT_ID && !process.env.FIREBASE_PROJECT_ID) {
      console.warn("[CONFIG WARN] Neither FIREBASE_SERVICE_ACCOUNT_JSON nor VITE_FIREBASE_PROJECT_ID is configured.");
    }
  }
}
