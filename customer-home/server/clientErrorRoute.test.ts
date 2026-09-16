import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import type { Server } from "http";
import type { AddressInfo } from "net";
import { createApp } from "./_core/app.js";
import { saveClientError, computeErrorDocId, purgeClientErrors } from "./db/clientErrors.js";
import { resetRateLimitForTests } from "./rateLimit.js";

const mockDocs = new Map<string, any>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "clientErrors") {
        return {
          doc: vi.fn((id: string) => ({
            get: vi.fn(async () => ({ exists: mockDocs.has(id), data: () => mockDocs.get(id) })),
            set: vi.fn(async (data: any) => { mockDocs.set(id, { ...data }); }),
            update: vi.fn(async (data: any) => {
              const prev = mockDocs.get(id) || {};
              mockDocs.set(id, { ...prev, ...data, count: (prev.count || 1) + 1 });
            }),
          })),
          where: vi.fn(() => ({
            limit: vi.fn(() => ({
              get: vi.fn(async () => ({
                docs: Array.from(mockDocs.entries()).map(([id, data]) => ({ id, data: () => data, ref: { delete: vi.fn() } })),
              })),
            })),
          })),
          limit: vi.fn(() => ({
            get: vi.fn(async () => ({
              docs: Array.from(mockDocs.entries()).map(([id, data]) => ({ id, data: () => data })),
            })),
          })),
        };
      }
      return {
        limit: vi.fn(() => ({ get: vi.fn().mockResolvedValue({ docs: [] }) })),
        doc: vi.fn(() => ({ get: vi.fn().mockResolvedValue({ exists: false, data: () => ({}) }) })),
        add: vi.fn().mockResolvedValue({ id: "mock-id" }),
      };
    }),
    batch: vi.fn(() => ({ delete: vi.fn((ref: any) => ref?.delete?.()), commit: vi.fn().mockResolvedValue(undefined) })),
  },
}));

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
        env: { ...process.env, NODE_ENV: "test", VITEST: "true", JWT_SECRET: "mock_jwt_secret_32_characters_min_len", CALENDAR_FEED_SECRET: "mock_feed_secret_123456789012345" },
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
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "TypeError: undefined",
        stack: "TypeError: undefined\n    at Component.tsx:10:5",
        url: "/living",
        userAgent: "Mozilla/5.0",
        viewport: "1920x1080",
        sessionId: "sess-1234",
        ts: Date.now(),
        buildId: "v1.0.0",
      }),
    });
    expect(res.status).toBe(204);
  });

  it("2. returns 400 Bad Request when empty body is sent", async () => {
    const url = await getTestAppUrl();
    const res = await fetch(`${url}/api/client-error`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "" });
    expect(res.status).toBe(400);
    expect(((await res.json()) as any).error).toBe("BAD_REQUEST");
  });

  it("3. returns 400 Bad Request when message is missing", async () => {
    const url = await getTestAppUrl();
    const res = await fetch(`${url}/api/client-error`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: "/test" }) });
    expect(res.status).toBe(400);
  });

  it("4. returns 413 Payload Too Large when body exceeds 32KB limit", async () => {
    const url = await getTestAppUrl();
    const res = await fetch(`${url}/api/client-error`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: "A".repeat(33 * 1024) }) });
    expect(res.status).toBe(413);
  });

  it("5. aggregates same error by incrementing count and updating lastSeenAt", async () => {
    const res1 = await saveClientError({ message: "Render crashed", stack: "Error at App:1", buildId: "b-1", ipHash: "hash-1" });
    expect(res1.count).toBe(1);
    const res2 = await saveClientError({ message: "Render crashed", stack: "Error at App:1", buildId: "b-1", ipHash: "hash-1" });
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

  it("8. masks phone, email, and RRN patterns in message, stack, url, and userAgent before storage", async () => {
    const url = await getTestAppUrl();
    const res = await fetch(`${url}/api/client-error`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "고객 010-1234-5678 결제 오류 유선 +82-2-1234-5678 및 02-9876-5432 주민번호 900101-1234567 및 050101-5234567 발생",
        stack: "Error: at user@example.com (+82-10-9876-5432:10)\n" + "S".repeat(9000),
        url: "/order?phone=010-5555-6666", userAgent: "Mozilla/5.0 contact:02-1234-5678",
      }),
    });
    expect(res.status).toBe(204);

    const stored = Array.from(mockDocs.values());
    const matched = stored.find((d) => typeof d.message === "string" && d.message.includes("결제 오류"));
    expect(matched).toBeDefined();
    expect(matched.message).toContain("010-****-5678");
    expect(matched.message).toContain("+82-2-****-5678");
    expect(matched.message).toContain("02-****-5432");
    expect(matched.message).toContain("900101-*******");
    expect(matched.message).toContain("050101-*******");
    expect(matched.message).not.toContain("050101-5234567");
    expect(matched.stack).toContain("us**@example.com");
    expect(matched.stack).toContain("+82-10-****-5432");
    expect(matched.stack.length).toBeLessThanOrEqual(8192);
    expect(matched.url).toContain("010-****-6666");
    expect(matched.userAgent).toContain("02-****-5678");
  });

  it("9. computeErrorDocId는 마스킹 전 원문 해시이므로 전화번호만 다른 두 에러는 서로 다른 문서 ID 생성", async () => {
    const err1 = await saveClientError({ message: "고객 010-1111-2222 주문 실패", ipHash: "h-1" });
    const err2 = await saveClientError({ message: "고객 010-3333-2222 주문 실패", ipHash: "h-2" });
    expect(err1.id).not.toBe(err2.id);
    expect(mockDocs.get(err1.id)?.message).toBe("고객 010-****-2222 주문 실패");
    expect(mockDocs.get(err2.id)?.message).toBe("고객 010-****-2222 주문 실패");
  });
});
