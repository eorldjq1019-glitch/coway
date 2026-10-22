export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? "",
  supabaseUrl: process.env.SUPABASE_URL ?? "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  sensitiveEnvelopeKey: process.env.SENSITIVE_ENVELOPE_KEY ?? "",
  dataPrimary: process.env.DATA_PRIMARY ?? "",
};

export function getKeyReadiness(): { envelope: boolean; ipHash: boolean } {
  const envelope = (process.env.SENSITIVE_ENVELOPE_KEY ?? ENV.sensitiveEnvelopeKey ?? "").trim().length >= 32;
  const ipHash = (process.env.IP_HASH_SECRET ?? "").trim().length >= 32;
  return { envelope, ipHash };
}

export function validateCoreEnv() {
  if (!ENV.sensitiveEnvelopeKey || ENV.sensitiveEnvelopeKey.length < 32) {
    console.warn("[CONFIG WARN] SENSITIVE_ENVELOPE_KEY 가 없거나 32자 미만입니다. 두 앱(partners·customer-home)이 같은 값을 쓰는지 확인하세요.");
  }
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
      throw new Error("[CONFIG] UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required in production.");
    }

    const readiness = getKeyReadiness();
    if (!readiness.envelope || !readiness.ipHash) {
      const missingKeys: string[] = [];
      if (!readiness.envelope) missingKeys.push("SENSITIVE_ENVELOPE_KEY");
      if (!readiness.ipHash) missingKeys.push("IP_HASH_SECRET");
      console.error(
        `[CONFIG] 운영 필수 키(${missingKeys.join(", ")})가 없거나 32자 미만입니다. 2단계 배포에서 기동 거부 예정`
      );
    }
  } else {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON && !process.env.VITE_FIREBASE_PROJECT_ID && !process.env.FIREBASE_PROJECT_ID) {
      console.warn("[CONFIG WARN] Neither FIREBASE_SERVICE_ACCOUNT_JSON nor VITE_FIREBASE_PROJECT_ID is configured.");
    }
  }
}

export function isDevServer(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === "development";
}
