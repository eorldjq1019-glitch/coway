import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { handlePartnersTrack } from "./track.js";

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

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
  resetRateLimitForTests: vi.fn(),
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

describe("track.ts IP hash fallback & production safety (PL-B7c-3)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    mockSet.mockClear();
    mockCommit.mockClear();
    mockDoc.mockClear();
    mockCollection.mockClear();
    mockBatch.mockClear();
    process.env = { ...originalEnv };
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  const sampleEvents = [{ type: "page_view", name: "home", ts: 1700000000000 }];

  it("(a) 비밀값 있음 -> ip_hash 64자 hex", async () => {
    process.env.IP_HASH_SECRET = "super-secret-ip-hash-secret-minimum-32chars";
    process.env.NODE_ENV = "production";

    const req = createMockReq("203.0.113.195", { sid: "test-sid-123456", events: sampleEvents });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(200);
    expect(mockSet).toHaveBeenCalledTimes(1);
    const savedRecord = mockSet.mock.calls[0][1];
    expect(savedRecord.ip_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("(b) 운영+없음 -> 저장 레코드 ip_hash === 'unconfigured', 응답 200, 레코드 어디에도 원 IP 문자열 없음", async () => {
    delete process.env.IP_HASH_SECRET;
    process.env.NODE_ENV = "production";

    const clientIp = "198.51.100.42";
    const req = createMockReq(clientIp, { sid: "test-sid-123456", events: sampleEvents });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(200);
    expect(mockSet).toHaveBeenCalledTimes(1);
    const savedRecord = mockSet.mock.calls[0][1];
    expect(savedRecord.ip_hash).toBe("unconfigured");

    const recordJson = JSON.stringify(savedRecord);
    expect(recordJson).not.toContain(clientIp);
  });

  it("(c) 비운영+없음 -> hex", async () => {
    delete process.env.IP_HASH_SECRET;
    process.env.NODE_ENV = "development";

    const req = createMockReq("127.0.0.1", { sid: "test-sid-123456", events: sampleEvents });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(200);
    expect(mockSet).toHaveBeenCalledTimes(1);
    const savedRecord = mockSet.mock.calls[0][1];
    expect(savedRecord.ip_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("(d) 공백 32개 비밀값 + 운영 -> 'unconfigured'", async () => {
    process.env.IP_HASH_SECRET = " ".repeat(32);
    process.env.NODE_ENV = "production";

    const clientIp = "192.0.2.77";
    const req = createMockReq(clientIp, { sid: "test-sid-123456", events: sampleEvents });
    const res = createMockRes();

    await handlePartnersTrack(req, res);

    expect(res.statusCode).toBe(200);
    expect(mockSet).toHaveBeenCalledTimes(1);
    const savedRecord = mockSet.mock.calls[0][1];
    expect(savedRecord.ip_hash).toBe("unconfigured");

    const recordJson = JSON.stringify(savedRecord);
    expect(recordJson).not.toContain(clientIp);
  });
});
