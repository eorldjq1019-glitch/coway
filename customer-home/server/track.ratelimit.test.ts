import { describe, expect, it, vi, beforeEach } from "vitest";
import { handleTrackRequest } from "./_core/track.js";
import { resetRateLimitForTests } from "./rateLimit.js";
import * as rateLimitModule from "./rateLimit.js";

vi.mock("../db/analyticsEvents.js", () => ({
  saveAnalyticsBatch: vi.fn().mockResolvedValue({ count: 1, storage: "firestore" }),
}));

vi.mock("./db/analyticsEvents.js", () => ({
  saveAnalyticsBatch: vi.fn().mockResolvedValue({ count: 1, storage: "firestore" }),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    batch: () => ({
      set: vi.fn(),
      commit: vi.fn().mockResolvedValue(undefined),
    }),
    collection: () => ({ doc: () => ({}) }),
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
    headers: {
      "x-forwarded-for": ip,
      "user-agent": "Mozilla/5.0",
    },
    socket: { remoteAddress: ip },
    body,
  } as any;
}

describe("handleTrackRequest — X-Forwarded-For 위조로 한도 우회 불가", () => {
  beforeEach(() => resetRateLimitForTests());

  it("XFF 를 매 요청 바꿔도 같은 접속지(req.ip)면 61번째에 429", async () => {
    for (let i = 0; i < 60; i++) {
      const req = { ...createMockReq(`203.0.113.${i}`), ip: "10.9.9.9" } as any;
      await handleTrackRequest(req, createMockRes());
    }
    const res = createMockRes();
    await handleTrackRequest({ ...createMockReq("198.51.100.77"), ip: "10.9.9.9" } as any, res);
    expect(res.statusCode).toBe(429);
  });
});

describe("handleTrackRequest rate limiting", () => {
  beforeEach(() => {
    resetRateLimitForTests();
    vi.clearAllMocks();
  });

  it("(a) returns 429 TOO_MANY_REQUESTS when rate limit is exceeded", async () => {
    const ip = "10.0.0.1";
    for (let i = 0; i < 60; i++) {
      const req = createMockReq(ip, {});
      const res = createMockRes();
      await handleTrackRequest(req, res);
      expect(res.statusCode).toBe(400);
    }

    const req = createMockReq(ip, {});
    const res = createMockRes();
    await handleTrackRequest(req, res);
    expect(res.statusCode).toBe(429);
    expect(res.body).toEqual({ error: "TOO_MANY_REQUESTS" });
  });

  it("(b) within limit, proceeds to 400 for invalid body and 200 for valid body", async () => {
    const ip = "10.0.0.2";
    const reqInvalid = createMockReq(ip, { invalid: "data" });
    const resInvalid = createMockRes();
    await handleTrackRequest(reqInvalid, resInvalid);
    expect(resInvalid.statusCode).toBe(400);
    expect(resInvalid.body).toEqual({ error: "BAD_REQUEST" });

    const validBody = {
      app: "customer",
      sid: "session_valid_12345",
      events: [
        { type: "page_view", name: "home", ts: Date.now(), props: {} },
      ],
    };
    const reqValid = createMockReq(ip, validBody);
    const resValid = createMockRes();
    await handleTrackRequest(reqValid, resValid);
    expect(resValid.statusCode).toBe(200);
    expect(resValid.body).toEqual({ success: true, count: 1, storage: "firestore" });
  });

  it("(c) fails open when assertRateLimit throws a non-TOO_MANY_REQUESTS error (e.g. Redis failure)", async () => {
    const ip = "10.0.0.3";
    const spy = vi.spyOn(rateLimitModule, "assertRateLimit").mockRejectedValueOnce(
      new Error("Redis connection refused")
    );

    const validBody = {
      app: "customer",
      sid: "session_valid_failopen",
      events: [
        { type: "page_view", name: "home", ts: Date.now(), props: {} },
      ],
    };
    const req = createMockReq(ip, validBody);
    const res = createMockRes();
    await handleTrackRequest(req, res);

    expect(spy).toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ success: true, count: 1, storage: "firestore" });
    spy.mockRestore();
  });
});
