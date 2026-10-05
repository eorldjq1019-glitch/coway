import { describe, expect, it, vi, beforeEach } from "vitest";
import { handlePartnersTrack } from "./track.js";
import { resetRateLimitForTests } from "./rateLimit.js";

const mockSet = vi.fn();
const mockCommit = vi.fn().mockResolvedValue(undefined);
const mockBatchWriter = {
  set: mockSet,
  commit: mockCommit,
};
const mockDoc = vi.fn().mockReturnValue({ id: "mock-doc-id" });
const mockCollection = vi.fn().mockReturnValue({
  doc: mockDoc,
});
const mockBatch = vi.fn().mockReturnValue(mockBatchWriter);

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    batch: () => mockBatch(),
    collection: (name: string) => mockCollection(name),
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

describe("handlePartnersTrack Firestore integration tests", () => {
  beforeEach(() => {
    resetRateLimitForTests();
    vi.restoreAllMocks();
    mockSet.mockClear();
    mockCommit.mockClear();
    mockDoc.mockClear();
    mockCollection.mockClear();
    mockBatch.mockClear();
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it("(1) Supabase 환경변수가 없으면 analytics_events에 batch set이 이벤트 수만큼 호출되고 app=partners, createdAt이 있다", async () => {
    const events = [
      { type: "page_view", name: "home", ts: 1700000000000 },
      { type: "cta_click", name: "apply_button", ts: 1700000001000 },
    ];
    const req = createMockReq("127.0.0.1", { sid: "test-sid-123456", events });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ success: true, count: 2 });
    expect(mockCollection).toHaveBeenCalledWith("analytics_events");
    expect(mockBatch).toHaveBeenCalledTimes(1);
    expect(mockSet).toHaveBeenCalledTimes(2);

    for (const call of mockSet.mock.calls) {
      const data = call[1];
      expect(data.app).toBe("partners");
      expect(data.createdAt).toBeInstanceOf(Date);
      expect(data.sid).toBe("test-sid-123456");
    }
    expect(mockCommit).toHaveBeenCalledTimes(1);
  });

  it("(2) Supabase 환경변수가 있고 fetch가 { ok: false }를 주면 Firestore로 폴백한다", async () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("error", { status: 500 }));

    const events = [{ type: "page_view", name: "home", ts: 1700000000000 }];
    const req = createMockReq("127.0.0.1", { sid: "test-sid-123456", events });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ success: true, count: 1 });
    expect(mockCollection).toHaveBeenCalledWith("analytics_events");
    expect(mockBatch).toHaveBeenCalledTimes(1);
    expect(mockSet).toHaveBeenCalledTimes(1);
    expect(mockCommit).toHaveBeenCalledTimes(1);
  });

  it("(3) Supabase가 ok: true면 Firestore 쓰기가 0회다", async () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const events = [{ type: "page_view", name: "home", ts: 1700000000000 }];
    const req = createMockReq("127.0.0.1", { sid: "test-sid-123456", events });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ success: true, count: 1 });
    expect(mockBatch).not.toHaveBeenCalled();
    expect(mockSet).not.toHaveBeenCalled();
    expect(mockCommit).not.toHaveBeenCalled();
  });

  it("(4) PII 키(phone)가 든 이벤트는 400이고 Firestore 쓰기가 0회다", async () => {
    const events = [
      { type: "page_view", name: "home", ts: 1700000000000, props: { phone: "010-1234-5678" } },
    ];
    const req = createMockReq("127.0.0.1", { sid: "test-sid-123456", events });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "PII forbidden in analytics props" });
    expect(mockBatch).not.toHaveBeenCalled();
    expect(mockSet).not.toHaveBeenCalled();
    expect(mockCommit).not.toHaveBeenCalled();
  });

  it("(5) Firestore 커밋이 throw해도 응답은 200이다", async () => {
    mockCommit.mockRejectedValueOnce(new Error("Firestore commit network error"));
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const events = [{ type: "page_view", name: "home", ts: 1700000000000 }];
    const req = createMockReq("127.0.0.1", { sid: "test-sid-123456", events });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ success: true, count: 1 });
    expect(consoleErrorSpy).toHaveBeenCalledWith("[track] save failed");
  });
});
