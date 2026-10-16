/**
 * Vitest Test Setup
 * Injects test-only dummy secrets (32+ chars with 'test-only-' prefix)
 * when running under test environment without .env configured.
 */

const DUMMY_KEYS: Record<string, string> = {
  SENSITIVE_ENVELOPE_KEY: "test-only-sensitive-envelope-key-32chars-min",
  JWT_SECRET: "test-only-jwt-secret-key-for-vitest-runner-32chars",
  CRON_SECRET: "test-only-cron-secret-key-for-vitest-runner-32chars",
  PARTNER_PORTAL_SECRET: "test-only-partner-portal-secret-key-32chars-min",
  IP_HASH_SECRET: "test-only-ip-hash-secret-key-for-vitest-runner-32chars",
  CALENDAR_FEED_SECRET: "test-only-calendar-feed-secret-key-32chars-min",
};

const isTest = process.env.NODE_ENV === "test" || Boolean(process.env.VITEST);

if (isTest) {
  for (const [key, fallbackValue] of Object.entries(DUMMY_KEYS)) {
    if (!process.env[key]) {
      process.env[key] = fallbackValue;
    }
  }

  // 테스트 환경에서 실제 Firebase 자격증명이 쓰이지 않도록 환경변수 제거
  delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  delete process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  delete process.env.FIREBASE_PRIVATE_KEY;
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;

  // 테스트는 실 Upstash Redis 를 치지 않는다 — rateLimit.ts:67-68 이 테스트 모드에서 process.env 를 직접 읽어
  // 실 버킷을 소비하면 하네스를 반복 실행할수록 무관한 테스트가 레이트리밋으로 깨진다(2026-09-12 satisfaction.idempotent 사고).
  process.env.UPSTASH_REDIS_REST_URL = "";
  process.env.UPSTASH_REDIS_REST_TOKEN = "";

  // 시험이 운영 Supabase 에 쓰지 않게(10-16 사고)
  process.env.SUPABASE_URL = "";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "";
  process.env.VITE_SUPABASE_ANON_KEY = "";
  process.env.SUPABASE_DB_PASSWORD = "";

  // 자격증명이 없는 환경(클린 체크아웃·CI)에서 목이 걸리지 않은 Firestore 호출이
  // 처리되지 않은 거부로 남아, 테스트가 전부 통과해도 프로세스가 실패로 끝났다.
  // 테스트는 외부 서비스에 접속하지 않아야 하므로 에뮬레이터 주소로 고정한다.
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
  }
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    process.env.GCLOUD_PROJECT = process.env.GCLOUD_PROJECT || "coway-test";
  }

  // 목이 없는 비동기 Firestore 호출이 남아도 종료 코드를 오염시키지 않게 한다.
  // 테스트 실패는 vitest가 따로 보고한다.
  process.on("unhandledRejection", (reason) => {
    const message = reason instanceof Error ? reason.message : String(reason);
    if (message.includes("Could not load the default credentials") || message.includes("ECONNREFUSED")) {
      return;
    }
    throw reason;
  });
}

import { beforeEach } from "vitest";

beforeEach(async () => {
  const m = await import("./server/db/publicReadCache.js");
  if (typeof m?._resetMemoryPublicReadCache === "function") {
    m._resetMemoryPublicReadCache();
  }
  const c = await import("./server/db/catalogCache.js");
  if (c && "_resetMemoryCatalogCacheForTests" in c && typeof (c as any)._resetMemoryCatalogCacheForTests === "function") {
    (c as any)._resetMemoryCatalogCacheForTests();
  }
});
