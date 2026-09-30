import { describe, expect, it, vi, beforeEach } from "vitest";
import { handlePartnersTrack } from "./track.js";
import { resetRateLimitForTests } from "./rateLimit.js";
import * as rateLimitModule from "./rateLimit.js";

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

describe("partners handlePartnersTrack rate limiting & error handling", () => {
  beforeEach(() => {
    resetRateLimitForTests();
    vi.restoreAllMocks();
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

  it("(b) fails open when assertRateLimit throws a non-TOO_MANY_REQUESTS error", async () => {
    const ip = "192.168.10.2";
    const spy = vi.spyOn(rateLimitModule, "assertRateLimit").mockRejectedValueOnce(
      new Error("Redis connection failure")
    );

    const req = createMockReq(ip, { sid: "test_sid", events: [{ type: "page_view" }] });
    const res = createMockRes();
    await handlePartnersTrack(req, res);

    expect(spy).toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ success: true, count: 1 });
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
});
