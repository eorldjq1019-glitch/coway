import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { reconcileConsultationMirror } from "./db/backupReconcile.js";
import { saveVaultInline } from "./db/leadVault.js";

let publicSnapshotsSelectCalls = 0;

vi.mock("./_core/env.js", () => ({
  ENV: {
    supabaseUrl: "https://test.supabase.co",
    supabaseServiceRoleKey: "test-key",
  },
  isTest: () => true,
  getProcessEnv: () => ({}),
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({
    from: (table: string) => ({
      select: (..._args: any[]) => {
        if (table === "public_snapshots") publicSnapshotsSelectCalls++;
        return Promise.resolve({ data: [] });
      },
      upsert: vi.fn().mockResolvedValue({ error: null }),
    }),
  }),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      startAfter: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      get: vi.fn().mockResolvedValue({ empty: true, docs: [] }),
    })),
  },
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

describe("SUP5A3 strict verification", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    publicSnapshotsSelectCalls = 0;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  it("backupReconcile: fetch reject (network error) results in 0 select calls on public_snapshots", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("network error"));
    publicSnapshotsSelectCalls = 0;
    const res = await reconcileConsultationMirror({ days: 3, max: 10 });
    expect(res.checked).toBe(0);
    expect(publicSnapshotsSelectCalls).toBe(0);
  });

  it("saveVaultInline: 3s Promise times out at 2s using fake timer", async () => {
    vi.useFakeTimers();
    try {
      const slowPromise = new Promise<{ ok: boolean; reason?: string }>((resolve) => {
        setTimeout(() => resolve({ ok: true }), 3000);
      });
      const p = saveVaultInline(slowPromise, 2000);
      await vi.advanceTimersByTimeAsync(2000);
      const res = await p;
      expect(res).toEqual({ ok: false, reason: "timeout" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("production code does not contain 'this?.' fallback pattern", () => {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const leadVaultCode = fs.readFileSync(path.join(__dirname, "db/leadVault.ts"), "utf-8");
    const backupReconcileCode = fs.readFileSync(path.join(__dirname, "db/backupReconcile.ts"), "utf-8");
    const autoAssignCode = fs.readFileSync(path.join(__dirname, "db/autoAssign.ts"), "utf-8");

    expect(leadVaultCode).not.toMatch(/this\?\./);
    expect(backupReconcileCode).not.toMatch(/this\?\./);
    expect(autoAssignCode).not.toMatch(/this\?\./);
  });
});
