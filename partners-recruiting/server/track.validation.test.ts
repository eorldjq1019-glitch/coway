import { describe, expect, it, vi, beforeEach } from "vitest";
import { handlePartnersTrack } from "./track.js";
import { resetRateLimitForTests } from "./rateLimit.js";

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

function createMockReq(ip: string, body: any = {}, headers: Record<string, string> = {}) {
  return {
    ip,
    headers: {
      "x-forwarded-for": ip,
      "user-agent": "Mozilla/5.0",
      ...headers,
    },
    socket: { remoteAddress: ip },
    body,
  } as any;
}

describe("partners handlePartnersTrack validation tests", () => {
  beforeEach(() => {
    resetRateLimitForTests();
    vi.restoreAllMocks();
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
  });

  it("sid 7자 → 400", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response());
    const req = createMockReq("127.0.0.1", {
      sid: "1234567",
      events: [{ type: "page_view", name: "test_event", ts: Date.now() }],
    });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Invalid analytics batch" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sid 129자 → 400", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response());
    const req = createMockReq("127.0.0.1", {
      sid: "a".repeat(129),
      events: [{ type: "page_view", name: "test_event", ts: Date.now() }],
    });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Invalid analytics batch" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("type 'hack' → 400", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response());
    const req = createMockReq("127.0.0.1", {
      sid: "valid_sid_123",
      events: [{ type: "hack", name: "test_event", ts: Date.now() }],
    });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Invalid analytics batch" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("name 101자 → 400", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response());
    const req = createMockReq("127.0.0.1", {
      sid: "valid_sid_123",
      events: [{ type: "page_view", name: "a".repeat(101), ts: Date.now() }],
    });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Invalid analytics batch" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("events 51개 → 400", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response());
    const events = Array.from({ length: 51 }, (_, i) => ({
      type: "page_view",
      name: `event_${i}`,
      ts: Date.now(),
    }));
    const req = createMockReq("127.0.0.1", {
      sid: "valid_sid_123",
      events,
    });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Invalid analytics batch" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("정상 1건 → 200 이고 저장 fetch 호출 인자의 records[0].type 이 'page_view'; 400 인 경우 fetch 호출 0회", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response());
    const validReq = createMockReq("127.0.0.1", {
      sid: "valid_sid_123",
      events: [{ type: "page_view", name: "home_view", ts: Date.now(), props: { key: "val" } }],
    });
    const validRes = createMockRes();

    await handlePartnersTrack(validReq, validRes);

    expect(validRes.statusCode).toBe(200);
    expect(validRes.body).toEqual({ success: true, count: 1 });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const callArgs = fetchSpy.mock.calls[0];
    const sentRecords = JSON.parse(callArgs[1]?.body as string);
    expect(sentRecords[0].type).toBe("page_view");
    expect(sentRecords[0].sid).toBe("valid_sid_123");
    expect(sentRecords[0].name).toBe("home_view");
  });

  it("XFF 를 바꿔도 req.ip 가 같으면 ip_hash 가 같다", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response());

    const req1 = createMockReq(
      "203.0.113.10",
      { sid: "valid_sid_123", events: [{ type: "page_view", name: "e1", ts: Date.now() }] },
      { "x-forwarded-for": "198.51.100.1" }
    );
    const res1 = createMockRes();
    await handlePartnersTrack(req1, res1);

    const req2 = createMockReq(
      "203.0.113.10",
      { sid: "valid_sid_123", events: [{ type: "page_view", name: "e2", ts: Date.now() }] },
      { "x-forwarded-for": "198.51.100.2" }
    );
    const res2 = createMockRes();
    await handlePartnersTrack(req2, res2);

    expect(res1.statusCode).toBe(200);
    expect(res2.statusCode).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    const records1 = JSON.parse(fetchSpy.mock.calls[0][1]?.body as string);
    const records2 = JSON.parse(fetchSpy.mock.calls[1][1]?.body as string);

    expect(records1[0].ip_hash).toBe(records2[0].ip_hash);
  });
});
