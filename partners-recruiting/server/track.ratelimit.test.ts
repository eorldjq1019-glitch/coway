import { describe, expect, it, vi, beforeEach } from "vitest";
import { handlePartnersTrack } from "./track.js";
import { resetRateLimitForTests } from "./rateLimit.js";
import * as rateLimitModule from "./rateLimit.js";

const mockBatch = vi.fn().mockReturnValue({
  set: vi.fn(),
  commit: vi.fn().mockResolvedValue(undefined),
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    batch: () => mockBatch(),
    collection: () => ({
      doc: vi.fn(() => ({})),
    }),
  },
}));

function createMockRes() {
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: any) {
      this.body = data;
      return this;
    },
  };
  return res;
}

function createMockReq(ip: string, body: any = {}) {
  return {
    ip,
    headers: {
      "x-forwarded-for": ip,
      "user-agent": "Mozilla/5.0",
    },
    socket: { remoteAddress: ip },
    body,
  } as any;
}

describe("partners handlePartnersTrack rate limiting & error handling", () => {
  beforeEach(() => {
    resetRateLimitForTests();
    vi.restoreAllMocks();
    mockBatch.mockClear();
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it("(a) returns 429 TOO_MANY_REQUESTS when 60 req/min limit is exceeded", async () => {
    const ip = "192.168.10.1";
    for (let i = 0; i < 60; i++) {
      const req = createMockReq(ip, { sid: "test_sid", events: [{ type: "page_view" }] });
      const res = createMockRes();
      await handlePartnersTrack(req, res);
      expect(res.statusCode).toBe(200);
    }

    const reqExceed = createMockReq(ip, { sid: "test_sid", events: [{ type: "page_view" }] });
    const resExceed = createMockRes();
    await handlePartnersTrack(reqExceed, resExceed);
    expect(resExceed.statusCode).toBe(429);
    expect(resExceed.body).toEqual({ error: "TOO_MANY_REQUESTS" });
  });

  it("(b) fails closed with 503 when assertRateLimit throws a non-TOO_MANY_REQUESTS error", async () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const ip = "192.168.10.2";
    const spy = vi.spyOn(rateLimitModule, "assertRateLimit").mockRejectedValueOnce(
      new Error("Redis connection failure")
    );

    const req = createMockReq(ip, { sid: "test_sid", events: [{ type: "page_view" }] });
    const res = createMockRes();
    await handlePartnersTrack(req, res);

    expect(spy).toHaveBeenCalled();
    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({ error: "RATE_LIMIT_UNAVAILABLE" });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mockBatch).not.toHaveBeenCalled();
  });

  it("(c) returns 500 without error message details on unexpected error", async () => {
    const ip = "192.168.10.3";
    const circularBody: any = { sid: "test_sid" };
    circularBody.self = circularBody;

    const req = createMockReq(ip, circularBody);
    const res = createMockRes();
    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: "Analytics error" });
    expect(res.body.message).toBeUndefined();
  });

  it("(d) IP 는 x-forwarded-for 가 아니라 req.ip 로 구분된다", async () => {
    const sharedXff = "203.0.113.1";
    const ipA = "10.0.0.1";
    const ipB = "10.0.0.2";
    const validBody = { sid: "test_sid", events: [{ type: "page_view" }] };

    // ipA 로 50회 — req.ip 가 다르므로 ipB 카운터에 영향 없음
    for (let i = 0; i < 50; i++) {
      const req: any = {
        ip: ipA,
        headers: { "x-forwarded-for": sharedXff, "user-agent": "Mozilla/5.0" },
        socket: { remoteAddress: sharedXff },
        body: validBody,
      };
      const res = createMockRes();
      await handlePartnersTrack(req, res);
      expect(res.statusCode).toBe(200);
    }

    // ipB 로 10회 — ipA 와 독립, 모두 200 이어야 함
    for (let i = 0; i < 10; i++) {
      const req: any = {
        ip: ipB,
        headers: { "x-forwarded-for": sharedXff, "user-agent": "Mozilla/5.0" },
        socket: { remoteAddress: sharedXff },
        body: validBody,
      };
      const res = createMockRes();
      await handlePartnersTrack(req, res);
      expect(res.statusCode).toBe(200);
    }

    // ipA 로 10회 더 (누적 60회) → 200
    for (let i = 0; i < 10; i++) {
      const req: any = {
        ip: ipA,
        headers: { "x-forwarded-for": sharedXff, "user-agent": "Mozilla/5.0" },
        socket: { remoteAddress: sharedXff },
        body: validBody,
      };
      const res = createMockRes();
      await handlePartnersTrack(req, res);
      expect(res.statusCode).toBe(200);
    }

    // ipA 로 61회째 → 429
    const reqExceed: any = {
      ip: ipA,
      headers: { "x-forwarded-for": sharedXff, "user-agent": "Mozilla/5.0" },
      socket: { remoteAddress: sharedXff },
      body: validBody,
    };
    const resExceed = createMockRes();
    await handlePartnersTrack(reqExceed, resExceed);
    expect(resExceed.statusCode).toBe(429);
    expect(resExceed.body).toEqual({ error: "TOO_MANY_REQUESTS" });

    // ipB 는 여전히 한도 내 — 200 이어야 함
    const reqBSafe: any = {
      ip: ipB,
      headers: { "x-forwarded-for": sharedXff, "user-agent": "Mozilla/5.0" },
      socket: { remoteAddress: sharedXff },
      body: validBody,
    };
    const resBSafe = createMockRes();
    await handlePartnersTrack(reqBSafe, resBSafe);
    expect(resBSafe.statusCode).toBe(200);
  });
});
