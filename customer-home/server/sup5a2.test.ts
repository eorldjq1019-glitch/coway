import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Timestamp, FieldPath } from "firebase-admin/firestore";
import { saveVaultInline, saveVaultForConsultation, backfillLeadVault } from "./db/leadVault.js";
import { purgeLeadBackupCopies } from "./db/leadVaultPurge.js";
import { reconcileConsultationMirror } from "./db/backupReconcile.js";

let mockEnv: any = { supabaseUrl: "https://test.supabase.co", supabaseServiceRoleKey: "test-service-key", sensitiveEnvelopeKey: "0123456789abcdef0123456789abcdef" };
vi.mock("./_core/env.js", () => ({
  ENV: new Proxy({}, { get: (_t, prop: string) => mockEnv[prop] }),
  isTest: () => true, getProcessEnv: () => mockEnv,
}));

let mockCaptureNeverResolves = false;
const mockCaptureServerError = vi.fn().mockImplementation(() => {
  if (mockCaptureNeverResolves) return new Promise(() => {});
  return Promise.resolve();
});
vi.mock("./_core/monitoring.js", () => ({ captureServerError: (...args: any[]) => mockCaptureServerError(...args) }));

const whereSpy = vi.fn(), limitSpy = vi.fn(), orderBySpy = vi.fn(), startAfterSpy = vi.fn();
let queryDocs: any[] = [], mockDocGetImpl: ((id: string) => any) | null = null;
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb) => cb({
      get: vi.fn().mockResolvedValue({ exists: false, data: () => ({}) }),
      create: vi.fn(), update: vi.fn(), set: vi.fn(),
    })),
    collection: vi.fn((colName: string) => {
      const q: any = {
        _col: colName,
        where(...args: any[]) { whereSpy(...args); return this; },
        orderBy(...args: any[]) { orderBySpy(...args); return this; },
        startAfter(...args: any[]) { startAfterSpy(...args); return this; },
        limit(n: number) { limitSpy(n); return this; },
        select() { return this; },
        async get() { return { empty: queryDocs.length === 0, docs: queryDocs }; },
        doc(id: string) {
          return {
            get: () => mockDocGetImpl ? mockDocGetImpl(id) : Promise.resolve({
              exists: true, id, data: () => ({ name: "홍길동", phone: "010-1234-5678", createdAt: new Date() }),
            }),
            delete: vi.fn().mockResolvedValue(undefined),
          };
        },
      };
      return q;
    }),
    batch: vi.fn(() => ({ delete: vi.fn(), commit: vi.fn().mockResolvedValue(undefined) })),
  },
}));

let mockSupabaseSelectCalls = 0;
vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({
    from: vi.fn((table: string) => ({
      select: vi.fn((...args: any[]) => {
        if (table === "public_snapshots") mockSupabaseSelectCalls++;
        return Promise.resolve({ data: [] });
      }),
      upsert: vi.fn().mockResolvedValue({ error: null }),
    })),
  }),
}));

describe("SUP5A2 strict verification", () => {
  const originalFetch = globalThis.fetch;
  beforeEach(() => {
    vi.clearAllMocks();
    mockCaptureNeverResolves = false;
    mockDocGetImpl = null;
    queryDocs = [];
    mockSupabaseSelectCalls = 0;
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  it("saveVaultInline: timeout ~2s even if firestore get takes 10s (fake timer)", async () => {
    vi.useFakeTimers();
    mockDocGetImpl = () => new Promise((resolve) => setTimeout(() => resolve({ exists: true, data: () => ({}) }), 10000));
    const p = saveVaultInline(saveVaultForConsultation("slow-doc"), 2000);
    await vi.advanceTimersByTimeAsync(2000);
    const res = await p;
    expect(res).toEqual({ ok: false, reason: "timeout" });
  });

  it("saveVaultForConsultation: returns without awaiting captureServerError even if it never finishes", async () => {
    mockCaptureNeverResolves = true;
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    mockDocGetImpl = () => Promise.resolve({ exists: true, data: () => ({ name: "test", phone: "010-1111-2222", createdAt: new Date() }) });
    const res = await saveVaultForConsultation("fail-doc");
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("http_500");
    await new Promise((r) => setTimeout(r, 20));
    expect(mockCaptureServerError).toHaveBeenCalledTimes(1);
    expect(mockCaptureServerError).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ stage: "leadVault.inline", id: "fail-doc", reason: "http_500" }),
    );
    mockCaptureNeverResolves = false;
  });

  it("createConsultationAtomic: succeeds even if dynamic import of leadVault rejects", async () => {
    const mockFactory = vi.fn(() => { throw new Error("load fail"); });
    vi.doMock("./db/leadVault.js", mockFactory);
    try {
      const { createConsultationAtomic } = await import("./db/autoAssign.js");
      const res = await createConsultationAtomic({ name: "김고객", phone: "010-9999-8888" });
      expect(res.isDuplicate).toBe(false);
      expect(res.id).toBeTruthy();
      expect(mockFactory).toHaveBeenCalledTimes(1);
    } finally {
      vi.doUnmock("./db/leadVault.js");
    }
  });

  it("backfill: records orderBy(createdAt, asc) then orderBy(documentId, asc) in sequence", async () => {
    orderBySpy.mockClear();
    queryDocs = [];
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("public_snapshots")) return { ok: true, json: async () => [{ payload: { createdAt: "2026-10-15T00:00:00.000Z", id: "prev-1" } }] };
      return { ok: true, status: 200 };
    });
    await backfillLeadVault({ max: 10 });
    expect(orderBySpy).toHaveBeenCalledTimes(2);
    expect(orderBySpy.mock.calls[0]).toEqual(["createdAt", "asc"]);
    expect(orderBySpy.mock.calls[1][0]).toEqual(FieldPath.documentId());
    expect(orderBySpy.mock.calls[1][1]).toBe("asc");
  });

  it("backfill: cursor POST 500 sets cursorSaved false and preserves prev cursor; POST ok sets cursorSaved true", async () => {
    const prevCursor = { createdAt: "2026-10-15T00:00:00.000Z", id: "c-prev" };
    queryDocs = [{ id: "c-new", data: () => ({ createdAt: new Date("2026-10-16T00:00:00.000Z"), phone: "010-1234-5678" }) }];

    globalThis.fetch = vi.fn().mockImplementation(async (url: string, opts: any) => {
      if (url.includes("public_snapshots") && (!opts?.method || opts.method === "GET")) return { ok: true, json: async () => [{ payload: prevCursor }] };
      if (url.includes("lead_vault") && opts?.method === "POST") return { ok: true, status: 200 };
      if (url.includes("public_snapshots") && opts?.method === "POST") return { ok: false, status: 500 };
      return { ok: true, status: 200 };
    });
    const resFail = await backfillLeadVault({ max: 10 });
    expect(resFail.cursorSaved).toBe(false);
    expect(resFail.cursor).toEqual(prevCursor);
    await new Promise((r) => setTimeout(r, 20));
    expect(mockCaptureServerError).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ stage: "leadVault.cursor", status: 500 }),
    );
    mockCaptureServerError.mockClear();

    globalThis.fetch = vi.fn().mockImplementation(async (url: string, opts: any) => {
      if (url.includes("public_snapshots") && (!opts?.method || opts.method === "GET")) return { ok: true, json: async () => [{ payload: prevCursor }] };
      if (url.includes("lead_vault") && opts?.method === "POST") return { ok: true, status: 200 };
      if (url.includes("public_snapshots") && opts?.method === "POST") return { ok: true, status: 200 };
      return { ok: true, status: 200 };
    });
    const resOk = await backfillLeadVault({ max: 10 });
    expect(resOk.cursorSaved).toBe(true);
    expect(resOk.cursor?.id).toBe("c-new");
  });

  it("purgeLeadBackupCopies: queries degradedLeads with exact where and limit(20) args", async () => {
    whereSpy.mockClear();
    limitSpy.mockClear();
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });
    await purgeLeadBackupCopies("target-cId-777");
    expect(whereSpy).toHaveBeenCalledWith("consultationId", "==", "target-cId-777");
    expect(limitSpy).toHaveBeenCalledWith(20);
  });

  it("backupReconcile: single-row lookup 500 results in 0 select calls on public_snapshots", async () => {
    mockSupabaseSelectCalls = 0;
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("public_snapshots")) return { ok: false, status: 500 };
      return { ok: true, status: 200, json: async () => [] };
    });
    await reconcileConsultationMirror({ days: 3, max: 10 });
    expect(mockSupabaseSelectCalls).toBe(0);
  });
});
