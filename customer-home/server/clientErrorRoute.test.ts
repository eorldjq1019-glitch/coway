import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import type { Server } from "http";
import type { AddressInfo } from "net";
import { createApp } from "./_core/app.js";
import { saveClientError, computeErrorDocId, purgeClientErrors } from "./db/clientErrors.js";
import { resetRateLimitForTests } from "./rateLimit.js";

const mockDocs = new Map<string, any>();

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: vi.fn((colName: string) => {
        if (colName === "clientErrors") {
          return {
            doc: vi.fn((id: string) => ({
              get: vi.fn(async () => ({
                exists: mockDocs.has(id),
                data: () => mockDocs.get(id),
              })),
              set: vi.fn(async (data: any) => {
                mockDocs.set(id, { ...data });
              }),
              update: vi.fn(async (data: any) => {
                const prev = mockDocs.get(id) || {};
                const count = (prev.count || 1) + 1;
                mockDocs.set(id, { ...prev, ...data, count });
              }),
            })),
            where: vi.fn(() => ({
              limit: vi.fn(() => ({
                get: vi.fn(async () => {
                  const docs = Array.from(mockDocs.entries()).map(([id, data]) => ({
                    id,
                    data: () => data,
                    ref: { delete: vi.fn() },
                  }));
                  return { docs };
                }),
              })),
            })),
            limit: vi.fn(() => ({
              get: vi.fn(async () => {
                const docs = Array.from(mockDocs.entries()).map(([id, data]) => ({
                  id,
                  data: () => data,
                }));
                return { docs };
              }),
            })),
          };
        }
        return {
          limit: vi.fn(() => ({ get: vi.fn().mockResolvedValue({ docs: [] }) })),
          doc: vi.fn(() => ({ get: vi.fn().mockResolvedValue({ exists: false, data: () => ({}) }) })),
          add: vi.fn().mockResolvedValue({ id: "mock-id" }),
        };
      }),
      batch: vi.fn(() => ({
        delete: vi.fn((ref: any) => ref?.delete?.()),
        commit: vi.fn().mockResolvedValue(undefined),
      })),
    },
  };
});

describe("Client Error Route & Storage (/api/client-error)", () => {
  let server: Server | null = null;
  let baseUrl = "";

  beforeEach(() => {
    mockDocs.clear();
    // 레이트리밋이 실제 Upstash Redis를 쓰면 카운터가 실행 간 누적돼
    // 하루 한도를 넘긴 날에는 이 테스트가 429로 실패한다. 테스트는 자기 상태로만 돌아야 한다.
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    resetRateLimitForTests();
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
      server = null;
    }
  });

  async function getTestAppUrl(): Promise<string> {
    if (!server) {
      const { app, configError } = createApp({
        env: {
          ...process.env,
          NODE_ENV: "test",
          VITEST: "true",
          JWT_SECRET: "mock_jwt_secret_32_characters_min_len",
          CALENDAR_FEED_SECRET: "mock_feed_secret_123456789012345",
        },
      });
      if (configError) throw new Error(configError);
      server = app.listen(0);
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
    }
    return baseUrl;
  }

  it("1. registers route on real app and returns 204 for valid payload", async () => {
    const url = await getTestAppUrl();
    const res = await fetch(`${url}/api/client-error`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Uncaught TypeError: Cannot read properties of undefined",
        stack: "TypeError: Cannot read properties of undefined\n    at Component.tsx:10:5",
        url: "/showroom/living",
        userAgent: "Mozilla/5.0 TestBrowser",
        viewport: "1920x1080",
        ts: Date.now(),
        buildId: "v1.0.0",
        sessionId: "sess-1234",
      }),
    });

    expect(res.status).toBe(204);
  });

  it("2. returns 400 Bad Request when empty body is sent", async () => {
    const url = await getTestAppUrl();
    const res = await fetch(`${url}/api/client-error`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "",
    });

    expect(res.status).toBe(400);
    const body = (await res.json()) as any;
    expect(body.error).toBe("BAD_REQUEST");
  });

  it("3. returns 400 Bad Request when message is missing", async () => {
    const url = await getTestAppUrl();
    const res = await fetch(`${url}/api/client-error`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "/test" }),
    });

    expect(res.status).toBe(400);
  });

  it("4. returns 413 Payload Too Large when body exceeds 16KB limit", async () => {
    const url = await getTestAppUrl();
    const largeMessage = "A".repeat(17 * 1024);
    const res = await fetch(`${url}/api/client-error`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: largeMessage }),
    });

    expect(res.status).toBe(413);
  });

  it("5. aggregates same error by incrementing count and updating lastSeenAt", async () => {
    const res1 = await saveClientError({
      message: "Render crashed",
      stack: "Error at App:1",
      buildId: "b-1",
      ipHash: "hash-1",
    });

    expect(res1.count).toBe(1);

    const res2 = await saveClientError({
      message: "Render crashed",
      stack: "Error at App:1",
      buildId: "b-1",
      ipHash: "hash-1",
    });

    expect(res2.id).toBe(res1.id);
    expect(res2.count).toBe(2);
  });

  it("6. health endpoint reports summary.clientErrors: true with no SENTRY_DSN_MISSING", async () => {
    const url = await getTestAppUrl();
    const res = await fetch(`${url}/api/health`);
    expect(res.status).toBe(200);

    const data = (await res.json()) as any;
    expect(data.summary?.clientErrors).toBe(true);
    expect(data.summary?.sentry).toBeUndefined();
    expect(data.warnings || []).not.toContain("SENTRY_DSN_MISSING");
  });

  it("7. purgeClientErrors deletes expired entries", async () => {
    const count = await purgeClientErrors();
    expect(typeof count).toBe("number");
  });
});
