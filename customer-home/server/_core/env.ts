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

export function validateCoreEnv() {
  if (ENV.isProduction) {
    if (!ENV.cookieSecret || ENV.cookieSecret.length < 32) {
      throw new Error("[SECURITY] JWT_SECRET must be at least 32 characters long in production.");
    }
    if (!ENV.firebaseServiceAccountJson) {
      throw new Error("[CONFIG] FIREBASE_SERVICE_ACCOUNT_JSON is required in production.");
    }
  } else {
    if (!ENV.cookieSecret) {
      console.warn("[SECURITY WARN] JWT_SECRET is not set. Using dev fallback secret.");
    }
  }
}


