import { describe, it, expect, vi, afterAll } from "vitest";
import express from "express";
import http from "http";
import type { AddressInfo } from "net";
import { buildHealthHandler } from "./_core/health.js";

vi.mock("./_core/firestore.js", () => ({
  firestoreEmulatorHost: null,
  firestore: {
    collection: vi.fn(() => ({
      limit: vi.fn(() => ({
        get: vi.fn().mockResolvedValue({ docs: [] }),
      })),
    })),
  },
}));

describe("M34c: Minimal Public /api/health and Authenticated Verbose Checks", () => {
  let server: http.Server | null = null;

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
      server = null;
    }
  });

  const testEnv: NodeJS.ProcessEnv = {
    NODE_ENV: "production",
    HEALTH_TOKEN: "valid-secret-health-token-12345",
    UPSTASH_REDIS_REST_URL: "https://mock-redis.upstash.io",
    UPSTASH_REDIS_REST_TOKEN: "mock-token",
    R2_ACCOUNT_ID: "mock-r2",
    R2_ACCESS_KEY_ID: "mock-access",
    R2_SECRET_ACCESS_KEY: "mock-secret",
    R2_PUBLIC_URL: "https://pub.r2.dev",
    SENSITIVE_ENVELOPE_KEY: Buffer.alloc(32, 1).toString("base64"),
  };

  const app = express();
  app.get("/api/health", buildHealthHandler(null, testEnv));

  async function startServer(): Promise<number> {
    if (!server) {
      server = http.createServer(app);
      await new Promise<void>((resolve) => server!.listen(0, resolve));
    }
    return (server.address() as AddressInfo).port;
  }

  it("1. Public unauthenticated request returns only ok, service, timestamp (no checks exposed)", async () => {
    const port = await startServer();
    const res = await fetch(`http://127.0.0.1:${port}/api/health`);
    expect(res.status).toBe(200);

    const json = (await res.json()) as any;
    expect(json.ok).toBe(true);
    expect(json.service).toBe("rental-home-experience");
    expect(typeof json.timestamp).toBe("string");
    expect(json.checks).toBeUndefined();
  });

  it("2. Verbose query without health token header does not expose checks", async () => {
    const port = await startServer();
    const res = await fetch(`http://127.0.0.1:${port}/api/health?verbose=1`);
    expect(res.status).toBe(200);

    const json = (await res.json()) as any;
    expect(json.ok).toBe(true);
    expect(json.checks).toBeUndefined();
  });

  it("3. Verbose query with invalid token does not expose checks", async () => {
    const port = await startServer();
    const res = await fetch(`http://127.0.0.1:${port}/api/health?verbose=1`, {
      headers: { "x-health-token": "wrong-token" },
    });
    expect(res.status).toBe(200);

    const json = (await res.json()) as any;
    expect(json.ok).toBe(true);
    expect(json.checks).toBeUndefined();
  });

  it("4. Verbose query with valid token returns detailed checks", async () => {
    const port = await startServer();
    const res = await fetch(`http://127.0.0.1:${port}/api/health?verbose=1`, {
      headers: { "x-health-token": "valid-secret-health-token-12345" },
    });
    expect(res.status).toBe(200);

    const json = (await res.json()) as any;
    expect(json.ok).toBe(true);
    expect(json.checks).toBeDefined();
    expect(json.checks.config).toBe("ok");
    expect(json.checks.firestore).toBe("ok");
    expect(json.checks.r2).toBe("configured");
    expect(json.checks.redis).toBe("configured");
    expect(json.checks.rateLimitBackend).toBe("redis");
    expect(json.summary?.clientErrors).toBe(true);
    expect(json.warnings || []).not.toContain("SENTRY_DSN_MISSING");
  });

  it("5. Verbose query with emulator host captures and returns firestoreEmulator host", async () => {
    const emuApp = express();
    emuApp.get(
      "/api/health",
      buildHealthHandler(null, {
        ...testEnv,
        FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
      })
    );
    const emuServer = http.createServer(emuApp);
    await new Promise<void>((resolve) => emuServer.listen(0, resolve));
    const emuPort = (emuServer.address() as AddressInfo).port;
    try {
      const res = await fetch(`http://127.0.0.1:${emuPort}/api/health?verbose=1`, {
        headers: { "x-health-token": "valid-secret-health-token-12345" },
      });
      expect(res.status).toBe(200);
      const json = (await res.json()) as any;
      expect(json.checks).toBeDefined();
      expect(json.checks.firestoreEmulator).toBe("127.0.0.1:8080");
      expect(["ok", "fail"]).toContain(json.checks.firestoreEmulatorProbe);
    } finally {
      await new Promise<void>((resolve) => emuServer.close(() => resolve()));
    }
  });

  it("6. Verbose query without emulator host returns null firestoreEmulator", async () => {
    const noEmuApp = express();
    noEmuApp.get(
      "/api/health",
      buildHealthHandler(null, {
        ...testEnv,
        FIRESTORE_EMULATOR_HOST: "",
      })
    );
    const noEmuServer = http.createServer(noEmuApp);
    await new Promise<void>((resolve) => noEmuServer.listen(0, resolve));
    const noEmuPort = (noEmuServer.address() as AddressInfo).port;
    try {
      const res = await fetch(`http://127.0.0.1:${noEmuPort}/api/health?verbose=1`, {
        headers: { "x-health-token": "valid-secret-health-token-12345" },
      });
      expect(res.status).toBe(200);
      const json = (await res.json()) as any;
      expect(json.checks).toBeDefined();
      expect(json.checks.firestoreEmulator).toBeNull();
      expect(json.checks.firestoreEmulatorProbe).toBeNull();
    } finally {
      await new Promise<void>((resolve) => noEmuServer.close(() => resolve()));
    }
  });
});
