import { describe, expect, it, vi, afterAll } from "vitest";
import type { Server } from "http";
import type { AddressInfo } from "net";
import { createApp } from "./_core/app.js";
import { getEnvWarnings } from "./_core/env.js";

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      limit: vi.fn(() => ({
        get: vi.fn().mockResolvedValue({ docs: [] }),
      })),
    })),
  },
  firestoreEmulatorHost: null,
  getFirestore: vi.fn(),
  getFirestoreDb: vi.fn(),
}));

describe("App Factory & Unified Configuration Guard", () => {
  let server: Server | null = null;

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((err) => (err ? reject(err) : resolve()));
      });
      server = null;
    }
  });

  it("(a) creates app with null configError and registers all endpoints when prod env is valid", () => {
    const validProdEnv: NodeJS.ProcessEnv = {
      NODE_ENV: "production",
      JWT_SECRET: "mock_super_secret_jwt_32_characters_minimum",
      FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
        client_email: "test@coway-project.iam.gserviceaccount.com",
        private_key: "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC3\n-----END PRIVATE KEY-----\n",
      }),
      R2_ACCOUNT_ID: "mock-r2-account-id",
      R2_ACCESS_KEY_ID: "mock-r2-access-key-id",
      R2_SECRET_ACCESS_KEY: "mock-r2-secret-access-key",
      R2_PUBLIC_URL: "https://pub-mock.r2.dev",
      UPSTASH_REDIS_REST_URL: "https://mock-redis.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "mock-upstash-token",
      OAUTH_SERVER_URL: "https://mock-oauth.coway.test",
    };

    const { app, configError } = createApp({ env: validProdEnv });
    expect(configError).toBeNull();

    const routerStack = (app as unknown as { _router: { stack: Array<{ route?: { path: string }; regexp?: RegExp }> } })._router.stack;
    const registeredPaths = routerStack
      .map((layer) => layer.route?.path)
      .filter(Boolean);

    expect(registeredPaths).toContain("/api/health");
    expect(registeredPaths).toContain("/api/oauth/callback");
    expect(registeredPaths).toContain("/manus-storage/*");

    const hasTrpc = routerStack.some(
      (layer) => layer.regexp && layer.regexp.test("/api/trpc")
    );
    expect(hasTrpc).toBe(true);
  });

  it("(b) captures missing configuration and responds with 503 on health check when prod env is invalid", async () => {
    const invalidProdEnv: NodeJS.ProcessEnv = {
      NODE_ENV: "production",
    };

    const { app, configError } = createApp({ env: invalidProdEnv });
    expect(typeof configError).toBe("string");
    expect(configError).toContain("JWT_SECRET");
    expect(configError).not.toContain("R2");
    expect(configError).not.toContain("UPSTASH");

    const warnings = getEnvWarnings(invalidProdEnv);
    expect(warnings.some((w) => w.includes("R2"))).toBe(true);
    expect(warnings.some((w) => w.includes("UPSTASH"))).toBe(true);

    server = app.listen(0);
    const addr = server.address() as AddressInfo;
    const port = addr.port;

    const res = await fetch(`http://127.0.0.1:${port}/api/health`);
    expect(res.status).toBe(503);

    const body = (await res.json()) as {
      ok: boolean;
      service: string;
      checks?: { config: string; firestore: string };
    };
    expect(body.service).toBe("rental-home-experience");
    expect(body.ok).toBe(false);

    // Also verify non-health /api routes return 503 CONFIG error
    const trpcRes = await fetch(`http://127.0.0.1:${port}/api/trpc`);
    expect(trpcRes.status).toBe(503);
    const trpcBody = (await trpcRes.json()) as { error: string; message?: string };
    expect(trpcBody.error).toBe("CONFIG");
    expect(trpcBody).not.toHaveProperty("message");
    expect(JSON.stringify(trpcBody)).not.toContain("JWT_SECRET");
  });
});
