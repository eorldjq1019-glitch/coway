import { defineConfig } from "vitest/config";
import path from "path";

const templateRoot = path.resolve(import.meta.dirname);

export default defineConfig({
  root: templateRoot,
  resolve: {
    alias: {
      "@": path.resolve(templateRoot, "client", "src"),
      "@shared": path.resolve(templateRoot, "shared"),
      "@assets": path.resolve(templateRoot, "attached_assets"),
    },
  },
  test: {
    environment: "node",
    setupFiles: ["./server/integration.setup.ts"],
    include: ["server/**/*.integration.test.ts"],
    env: {
      FIREBASE_PROJECT_ID: "coway-2026",
      GCLOUD_PROJECT: "coway-2026",
      MFA_ENFORCE: "false",
      SUPABASE_URL: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      R2_ACCOUNT_ID: "",
      R2_ACCESS_KEY_ID: "",
      R2_SECRET_ACCESS_KEY: "",
      R2_PUBLIC_URL: "",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      SENSITIVE_ENVELOPE_KEY: "test-only-sensitive-envelope-key-32chars-min",
      JWT_SECRET: "test-only-jwt-secret-key-for-vitest-runner-32chars",
      CRON_SECRET: "test-only-cron-secret-key-for-vitest-runner-32chars",
      PARTNER_PORTAL_SECRET: "test-only-partner-portal-secret-key-32chars-min",
      IP_HASH_SECRET: "test-only-ip-hash-secret-key-for-vitest-runner-32chars",
      CALENDAR_FEED_SECRET: "test-only-calendar-feed-secret-key-32chars-min",
      BUILT_IN_FORGE_API_URL: "http://127.0.0.1:9999",
      BUILT_IN_FORGE_API_KEY: "test-forge-api-key",
    },
    testTimeout: 20000,
  },
});
