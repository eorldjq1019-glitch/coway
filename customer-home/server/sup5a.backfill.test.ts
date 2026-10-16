import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Timestamp, FieldPath } from "firebase-admin/firestore";
import { backfillLeadVault } from "./db/leadVault.js";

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

let mockQueryHandler: ((params: any) => any[]) | null = null;
const startAfterSpy = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => {
      const q: any = {
        _where: [] as any[],
        _orders: [] as any[],
        _startAfter: null as any,
        _limit: 50,
        where(...args: any[]) { this._where.push(args); return this; },
        orderBy(...args: any[]) { this._orders.push(args); return this; },
        startAfter(...args: any[]) { startAfterSpy(...args); this._startAfter = args; return this; },
        limit(n: number) { this._limit = n; return this; },
        async get() {
          const docs = mockQueryHandler ? mockQueryHandler(this) : [];
          return { empty: docs.length === 0, docs };
        },
      };
      return q;
    }),
  },
}));

describe("leadVault - backfillLeadVault", () => {
  const originalFetch = globalThis.fetch;
  let fetchHistory: { url: string; opts: any }[] = [];

  beforeEach(() => {
    vi.clearAllMocks();
    fetchHistory = [];
    mockEnv = {
      supabaseUrl: "https://test.supabase.co",
      supabaseServiceRoleKey: "test-service-key",
      sensitiveEnvelopeKey: "0123456789abcdef0123456789abcdef",
    };
  });
  afterEach(() => { globalThis.fetch = originalFetch; });

  it("advances cursor across 60 docs with same createdAt (50 then 10) with 0 dups/missing, and startAfter receives (Timestamp, id)", async () => {
    const fixedDate = new Date("2026-10-15T10:00:00.000Z");
    const all60Docs = Array.from({ length: 60 }, (_, i) => ({
      id: `doc-${String(i).padStart(2, "0")}`,
      data: () => ({ createdAt: fixedDate, name: `고객${i}`, phone: "010-1111-2222" }),
    }));

    // Round 1: no cursor initially
    let currentCursor: any = null;
    globalThis.fetch = vi.fn().mockImplementation(async (url: string, opts: any) => {
      fetchHistory.push({ url, opts });
      const method = opts?.method || "GET";
      if (url.includes("public_snapshots") && method === "GET") {
        return { ok: true, json: async () => (currentCursor ? [{ payload: currentCursor }] : []) };
      }
      if (url.includes("public_snapshots") && method === "POST") {
        currentCursor = JSON.parse(opts.body).payload;
        return { ok: true, status: 200 };
      }
      if (url.includes("lead_vault") && opts?.method === "POST") {
        return { ok: true, status: 200 };
      }
      return { ok: true, status: 200 };
    });

    mockQueryHandler = (q) => {
      if (q._startAfter) {
        const afterId = q._startAfter[1];
        const idx = all60Docs.findIndex(d => d.id === afterId);
        return all60Docs.slice(idx + 1, idx + 1 + q._limit);
      }
      return all60Docs.slice(0, q._limit);
    };

    const res1 = await backfillLeadVault({ max: 50 });
    expect(res1.scanned).toBe(50);
    expect(res1.upserted).toBe(50);
    expect(res1.cursor?.id).toBe("doc-49");

    const getCursorCall = fetchHistory.find(f => f.url.includes("public_snapshots") && (!f.opts?.method || f.opts.method === "GET"));
    expect(getCursorCall?.url).toMatch(/key=eq\.vault(%3A|:)cursor/);

    // Round 2: using the saved cursor
    const res2 = await backfillLeadVault({ max: 50 });
    expect(res2.scanned).toBe(10);
    expect(res2.upserted).toBe(10);
    expect(res2.cursor?.id).toBe("doc-59");

    expect(startAfterSpy).toHaveBeenCalledWith(expect.any(Timestamp), "doc-49");
  });

  it("creates tombstone row when isPurged === true", async () => {
    mockQueryHandler = () => [
      { id: "purged-1", data: () => ({ isPurged: true, createdAt: new Date() }) },
    ];
    let postedRows: any[] = [];
    globalThis.fetch = vi.fn().mockImplementation(async (url: string, opts: any) => {
      if (url.includes("lead_vault") && opts?.method === "POST") {
        postedRows = JSON.parse(opts.body);
      }
      return { ok: true, status: 200, json: async () => [] };
    });

    const res = await backfillLeadVault({ max: 50 });
    expect(res.scanned).toBe(1);
    expect(postedRows.length).toBe(1);
    expect(postedRows[0]).toMatchObject({
      id: "purged-1",
      payload_enc: "",
      phone_hash: null,
      source_path: "tombstone",
    });
    expect(postedRows[0].deleted_at).toBeTruthy();
  });

  it("does not update cursor when upsert fails", async () => {
    mockQueryHandler = () => [
      { id: "fail-doc", data: () => ({ createdAt: new Date() }) },
    ];
    let cursorUpdated = false;
    globalThis.fetch = vi.fn().mockImplementation(async (url: string, opts: any) => {
      if (url.includes("lead_vault")) return { ok: false, status: 500 };
      if (url.includes("public_snapshots") && opts?.method === "POST") {
        cursorUpdated = true;
      }
      return { ok: true, status: 200, json: async () => [] };
    });

    const res = await backfillLeadVault({ max: 50 });
    expect(res.failed).toBe(1);
    expect(cursorUpdated).toBe(false);
  });

  it("does not save cursor and loops pages until finished when sinceMs is passed", async () => {
    let pageCalls = 0;
    const makeBatch = (startIdx: number, count: number) =>
      Array.from({ length: count }, (_, i) => ({
        id: `batch-${startIdx + i}`,
        data: () => ({ createdAt: new Date(), phone: "010-1234-5678" }),
      }));

    mockQueryHandler = (q) => {
      pageCalls++;
      if (!q._startAfter) return makeBatch(0, 10);
      const afterId = q._startAfter[1];
      if (afterId === "batch-9") return makeBatch(10, 5); // last page (5 < max 10)
      return [];
    };

    let cursorSaved = false;
    globalThis.fetch = vi.fn().mockImplementation(async (url: string, opts: any) => {
      if (url.includes("public_snapshots") && opts?.method === "POST") cursorSaved = true;
      return { ok: true, status: 200, json: async () => [] };
    });

    const res = await backfillLeadVault({ max: 10, sinceMs: 3 * 86400000 });
    expect(res.scanned).toBe(15);
    expect(res.upserted).toBe(15);
    expect(cursorSaved).toBe(false);
    expect(pageCalls).toBe(2);
  });
});
