import { describe, expect, it, vi, beforeEach } from "vitest";
import { analyticsExpireAt, handlePartnersTrack } from "./track.js";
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

describe("Partners track analytics TTL expireAt tests", () => {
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

  it("analyticsExpireAt calculates exact date (+13 months)", () => {
    const base = new Date("2026-10-06T00:00:00Z");
    const expireAt = analyticsExpireAt(base);
    expect(expireAt.getUTCFullYear()).toBe(2027);
    expect(expireAt.getUTCMonth()).toBe(10);
    expect(expireAt.getUTCDate()).toBe(6);
  });

  it("Firestore 폴백 저장 시 각 문서에 expireAt 필드가 있고 createdAt 기준 +13개월이다", async () => {
    const events = [
      { type: "page_view", name: "home", ts: 1700000000000 },
      { type: "cta_click", name: "apply_button", ts: 1700000001000 },
    ];
    const req = createMockReq("127.0.0.1", { sid: "test-sid-123456", events });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(200);
    expect(mockSet).toHaveBeenCalledTimes(2);

    for (const call of mockSet.mock.calls) {
      const data = call[1];
      expect(data.app).toBe("partners");
      expect(data.createdAt).toBeInstanceOf(Date);
      expect(data.expireAt).toBeInstanceOf(Date);
      const diffMs = data.expireAt.getTime() - data.createdAt.getTime();
      expect(diffMs).toBeGreaterThan(390 * 24 * 3600 * 1000);
    }
  });
});
