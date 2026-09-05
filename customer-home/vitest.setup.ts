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
}
