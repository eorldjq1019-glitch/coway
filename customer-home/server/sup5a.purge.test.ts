import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { purgeLeadBackupCopies } from "./db/leadVault.js";
import { purgeLeadRelated } from "./db/retentionScope.js";

let mockEnv: any = {
  supabaseUrl: "https://test.supabase.co",
  supabaseServiceRoleKey: "test-service-key",
};

vi.mock("./_core/env.js", () => ({
  ENV: new Proxy({}, { get: (_t, prop: string) => mockEnv[prop] }),
  isTest: () => true,
  getProcessEnv: () => mockEnv,
}));

const mockDocDelete = vi.fn();
const mockBatchDelete = vi.fn();
const mockBatchCommit = vi.fn().mockResolvedValue(undefined);
const mockDegradedQueryGet = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "degradedLeads") {
        return {
          doc: vi.fn(() => ({ delete: mockDocDelete })),
          where: vi.fn(() => ({
            limit: vi.fn(() => ({
              get: mockDegradedQueryGet,
            })),
          })),
        };
      }
      return {
        doc: vi.fn(() => ({
          get: vi.fn().mockResolvedValue({ exists: false }),
          update: vi.fn().mockResolvedValue(undefined),
          delete: vi.fn().mockResolvedValue(undefined),
        })),
        where: vi.fn(() => ({
          limit: vi.fn(() => ({
            get: vi.fn().mockResolvedValue({ empty: true, docs: [] }),
          })),
          get: vi.fn().mockResolvedValue({ empty: true, docs: [] }),
        })),
      };
    }),
    batch: vi.fn(() => ({
      delete: mockBatchDelete,
      commit: mockBatchCommit,
    })),
  },
}));

describe("leadVault & retentionScope - purge", () => {
  const originalFetch = globalThis.fetch;
  let fetchHistory: { url: string; method: string; opts: any }[] = [];

  beforeEach(() => {
    vi.clearAllMocks();
    fetchHistory = [];
    mockEnv = { supabaseUrl: "https://test.supabase.co", supabaseServiceRoleKey: "test-service-key" };
    mockDegradedQueryGet.mockResolvedValue({ empty: true, docs: [] });
  });
  afterEach(() => { globalThis.fetch = originalFetch; });

  it("purgeLeadBackupCopies executes all 4 requests with properly encoded URL and deletes degradedLeads", async () => {
    const degradedDocs = [
      { id: "deg-1", ref: { id: "deg-1" } },
      { id: "deg-2", ref: { id: "deg-2" } },
    ];
    mockDegradedQueryGet.mockResolvedValue({ empty: false, docs: degradedDocs });

    globalThis.fetch = vi.fn().mockImplementation(async (url: string, opts: any) => {
      fetchHistory.push({ url, method: opts?.method || "GET", opts });
      if (url.includes("lead_vault") && opts?.method === "PATCH") {
        return { ok: true, status: 200, json: async () => [{ id: "c:special/1" }] };
      }
      return { ok: true, status: 200 };
    });

    const failed = await purgeLeadBackupCopies("c:special/1");
    expect(failed).toEqual([]);

    const enc = encodeURIComponent("c:special/1");
    expect(fetchHistory.some(f => f.method === "PATCH" && f.url.includes(`lead_vault?id=eq.${enc}`))).toBe(true);
    expect(fetchHistory.some(f => f.method === "DELETE" && f.url.includes(`consultation_leads?id=eq.${enc}`))).toBe(true);
    expect(fetchHistory.some(f => f.method === "DELETE" && f.url.includes(`failover_leads?or=(id.eq.${enc},consultation_id.eq.${enc})`))).toBe(true);

    expect(mockDocDelete).toHaveBeenCalledTimes(1);
    expect(mockBatchDelete).toHaveBeenCalledTimes(2);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it("purgeLeadBackupCopies POSTs tombstone when PATCH returns empty array", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async (url: string, opts: any) => {
      fetchHistory.push({ url, method: opts?.method || "GET", opts });
      if (url.includes("lead_vault") && opts?.method === "PATCH") {
        return { ok: true, status: 200, json: async () => [] };
      }
      return { ok: true, status: 200 };
    });

    const failed = await purgeLeadBackupCopies("c-new");
    expect(failed).toEqual([]);
    const postTombstone = fetchHistory.find(f => f.method === "POST" && f.url.includes("lead_vault"));
    expect(postTombstone).toBeTruthy();
    const body = JSON.parse(postTombstone!.opts.body);
    expect(body.id).toBe("c-new");
    expect(body.source_path).toBe("tombstone");
  });

  it("purgeLeadBackupCopies returns table names on DELETE failures", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async (url: string, opts: any) => {
      if (url.includes("consultation_leads")) return { ok: false, status: 500 };
      if (url.includes("failover_leads")) return { ok: false, status: 502 };
      return { ok: true, status: 200, json: async () => [{ id: "1" }] };
    });

    const failed = await purgeLeadBackupCopies("c-err");
    expect(failed).toContain("consultation_leads");
    expect(failed).toContain("failover_leads");
  });

  it("purgeLeadBackupCopies skips a-c and only runs d when Supabase is not configured", async () => {
    mockEnv = {};
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy;

    const failed = await purgeLeadBackupCopies("c-unconf");
    expect(failed).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mockDocDelete).toHaveBeenCalledTimes(1);
  });

  it("purgeLeadRelated adds backup: prefixed errors when backup purge fails", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("consultation_leads")) return { ok: false, status: 500 };
      return { ok: true, status: 200, json: async () => [{ id: "1" }] };
    });

    const counts = await purgeLeadRelated("c-related-fail", { legalHold: false });
    expect(counts.errors).toContain("backup:consultation_leads");
  });
});
