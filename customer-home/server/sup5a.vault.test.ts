import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { buildVaultRow, upsertVaultRows, saveVaultForConsultation, toIso } from "./db/leadVault.js";
import { decryptLeadField } from "./db/leadCrypto.js";

let mockEnv: any = {
  supabaseUrl: "https://test.supabase.co",
  supabaseServiceRoleKey: "test-service-key",
  sensitiveEnvelopeKey: "0123456789abcdef0123456789abcdef",
};

vi.mock("./_core/env.js", () => ({
  ENV: new Proxy({}, { get: (_t, prop: string) => mockEnv[prop] }),
  isTest: () => true,
  getProcessEnv: () => mockEnv,
}));

const mockDocGet = vi.fn();
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({ get: (...args: any[]) => mockDocGet(...args) })),
    })),
  },
}));

const mockCaptureServerError = vi.fn();
vi.mock("./_core/monitoring.js", () => ({
  captureServerError: (...args: any[]) => mockCaptureServerError(...args),
}));

describe("leadVault - vault row & upsert & save", () => {
  const originalFetch = globalThis.fetch;
  beforeEach(() => {
    vi.clearAllMocks();
    mockEnv = {
      supabaseUrl: "https://test.supabase.co",
      supabaseServiceRoleKey: "test-service-key",
      sensitiveEnvelopeKey: "0123456789abcdef0123456789abcdef",
    };
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  it("buildVaultRow converts Timestamp, Date, and nested to ISO, and decrypts to original JSON", async () => {
    const testDate = new Date("2026-10-16T00:00:00.000Z");
    const data = {
      name: "홍길동",
      createdAt: { toDate: () => testDate },
      nested: { appointmentDate: testDate },
      phoneHash: "hash-1234",
    };
    const row = await buildVaultRow("lead-1", data, "inline");
    expect(row.id).toBe("lead-1");
    expect(row.source_path).toBe("inline");
    expect(row.phone_hash).toBe("hash-1234");
    expect(row.created_at).toBe(testDate.toISOString());

    const decrypted = JSON.parse(decryptLeadField(row.payload_enc));
    expect(decrypted.name).toBe("홍길동");
    expect(decrypted.createdAt).toBe(testDate.toISOString());
    expect(decrypted.nested.appointmentDate).toBe(testDate.toISOString());
  });

  it("buildVaultRow marks >512KiB as too_large without payload_enc", async () => {
    const hugeData = { big: "x".repeat(600 * 1024), phoneHash: "hash-huge" };
    const row = await buildVaultRow("huge-1", hugeData, "inline");
    expect(row.source_path).toBe("too_large");
    expect(row.payload_enc).toBe("");
    expect(row.phone_hash).toBe("hash-huge");
    expect(mockCaptureServerError).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ stage: "leadVault.tooLarge", id: "huge-1" })
    );
  });

  it("buildVaultRow falls back to computing phoneHash from data.phone if phoneHash is missing", async () => {
    const row = await buildVaultRow("p-1", { phone: "010-1234-5678" }, "backfill");
    expect(row.phone_hash).toBeTruthy();
    expect(typeof row.phone_hash).toBe("string");
  });

  it("upsertVaultRows includes merge-duplicates Prefer header and returns true on 200", async () => {
    let capturedHeaders: any = null;
    globalThis.fetch = vi.fn().mockImplementation(async (_url, opts) => {
      capturedHeaders = opts.headers;
      return { ok: true, status: 200 };
    });
    const res = await upsertVaultRows([{ id: "1", payload_enc: "enc", phone_hash: null, source_path: "inline" }]);
    expect(res.ok).toBe(true);
    expect(capturedHeaders["Prefer"]).toContain("resolution=merge-duplicates");
  });

  it("upsertVaultRows returns ok:false with reason http_500 on 500", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    const res = await upsertVaultRows([{ id: "1", payload_enc: "enc", phone_hash: null, source_path: "inline" }]);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("http_500");
  });

  it("upsertVaultRows aborts and returns timeout when fetch does not respond within 2000ms", async () => {
    vi.useFakeTimers();
    let receivedSignal: AbortSignal | undefined;
    globalThis.fetch = vi.fn().mockImplementation((_url, opts) => {
      receivedSignal = opts?.signal;
      return new Promise((_resolve, reject) => {
        opts?.signal?.addEventListener("abort", () => {
          const err = new Error("aborted");
          err.name = "AbortError";
          reject(err);
        });
      });
    });

    const promise = upsertVaultRows([{ id: "1", payload_enc: "enc", phone_hash: null, source_path: "inline" }], 2000);
    await vi.advanceTimersByTimeAsync(10);
    expect(receivedSignal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    const res = await promise;
    expect(receivedSignal?.aborted).toBe(true);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("timeout");
  });

  it("upsertVaultRows with unconfigured vault makes 0 fetch calls and returns disabled", async () => {
    mockEnv = {};
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy;
    const res = await upsertVaultRows([{ id: "1", payload_enc: "enc", phone_hash: null, source_path: "inline" }]);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("disabled");
  });

  it("saveVaultForConsultation when unconfigured makes 0 Firestore and 0 fetch calls", async () => {
    mockEnv = {};
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy;
    const res = await saveVaultForConsultation("c-1");
    expect(mockDocGet).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("disabled");
  });

  it("saveVaultForConsultation when configured gets doc and POSTs to lead_vault", async () => {
    mockDocGet.mockResolvedValue({
      exists: true,
      data: () => ({ name: "이몽룡", phoneHash: "ph-1", createdAt: new Date() }),
    });
    let postedBody: any = null;
    globalThis.fetch = vi.fn().mockImplementation(async (_url, opts) => {
      postedBody = JSON.parse(opts.body);
      return { ok: true, status: 200 };
    });
    const res = await saveVaultForConsultation("lead-abc");
    expect(res.ok).toBe(true);
    expect(mockDocGet).toHaveBeenCalledTimes(1);
    expect(Array.isArray(postedBody)).toBe(true);
    expect(postedBody[0].id).toBe("lead-abc");
  });
});
