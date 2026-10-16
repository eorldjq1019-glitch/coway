import { describe, it, expect, vi, beforeEach } from "vitest";
import { createConsultationAtomic } from "./db/autoAssign.js";
import { reconcileConsultationMirror } from "./db/backupReconcile.js";
import * as leadVaultModule from "./db/leadVault.js";

const mockCaptureServerError = vi.fn();
vi.mock("./_core/monitoring.js", () => ({
  captureServerError: (...args: any[]) => mockCaptureServerError(...args),
}));

const mockVaultSave = vi.fn();
vi.mock("./db/leadVault.js", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    saveVaultForConsultation: (...args: any[]) => mockVaultSave(...args),
  };
});

let mockIsDuplicate = false;
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb) => {
      const tx = {
        get: vi.fn().mockResolvedValue({ exists: false, data: () => ({}) }),
        create: vi.fn(),
        update: vi.fn(),
        set: vi.fn(),
      };
      if (mockIsDuplicate) return { id: "existing-id", isDuplicate: true };
      return cb(tx);
    }),
    collection: vi.fn((colName: string) => ({
      doc: vi.fn((id: string) => ({
        get: vi.fn().mockResolvedValue({
          exists: true,
          id,
          data: () => ({
            name: "enc:v1:fakeName",
            phone: "enc:v1:fakePhone",
            isPurged: true,
            createdAt: new Date(),
          }),
        }),
      })),
      where: vi.fn(() => ({
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn(() => ({
          get: vi.fn().mockResolvedValue({
            empty: false,
            docs: [{ id: "purged-lead-1", data: () => ({ isPurged: true, createdAt: new Date() }) }],
          }),
        })),
        get: vi.fn().mockResolvedValue({ empty: true, docs: [] }),
      })),
    })),
  },
}));

const mockConsultationLeadsUpsert = vi.fn().mockResolvedValue({ error: null });
const mockSnapshotsUpsert = vi.fn().mockResolvedValue({ error: null });
vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({
    from: (table: string) => ({
      select: () => ({
        eq: () => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null }) }),
        in: vi.fn().mockResolvedValue({ data: [] }),
      }),
      upsert: (...args: any[]) => {
        if (table === "consultation_leads") return mockConsultationLeadsUpsert(...args);
        return mockSnapshotsUpsert(...args);
      },
    }),
  }),
}));

describe("leadVault atomic integration & PII check", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsDuplicate = false;
    mockVaultSave.mockResolvedValue({ ok: true });
    mockConsultationLeadsUpsert.mockResolvedValue({ error: null });
    mockSnapshotsUpsert.mockResolvedValue({ error: null });
  });

  it("createConsultationAtomic calls saveVaultForConsultation once for new lead", async () => {
    const input = {
      name: "홍길동",
      phone: "010-1234-5678",
      idempotencyKey: "new-consult-1",
      preferredContactMethod: "전화",
    };
    const res = await createConsultationAtomic(input);
    expect(res.id).toBe("new-consult-1");
    expect(res.isDuplicate).toBe(false);
    expect(mockVaultSave).toHaveBeenCalledTimes(1);
    expect(mockVaultSave).toHaveBeenCalledWith("new-consult-1");
  });

  it("createConsultationAtomic does NOT call saveVaultForConsultation when duplicate", async () => {
    mockIsDuplicate = true;
    const input = {
      name: "홍길동",
      phone: "010-1234-5678",
      idempotencyKey: "dup-key",
      preferredContactMethod: "전화",
    };
    const res = await createConsultationAtomic(input);
    expect(res.isDuplicate).toBe(true);
    expect(mockVaultSave).not.toHaveBeenCalled();
  });

  it("createConsultationAtomic succeeds even if saveVaultForConsultation rejects", async () => {
    mockVaultSave.mockRejectedValue(new Error("Supabase down"));
    const input = {
      name: "홍길동",
      phone: "010-1234-5678",
      idempotencyKey: "resilient-1",
      preferredContactMethod: "전화",
    };
    const res = await createConsultationAtomic(input);
    expect(res.id).toBe("resilient-1");
    expect(res.isDuplicate).toBe(false);
  });

  it("createConsultationAtomic succeeds even if leadVault throws synchronously", async () => {
    mockVaultSave.mockImplementation(() => { throw new Error("Sync crash"); });
    const res = await createConsultationAtomic({ name: "홍길동", phone: "010-1234-5678", idempotencyKey: "crash-1" });
    expect(res.id).toBe("crash-1");
    expect(res.isDuplicate).toBe(false);
  });

  it("backupReconcile skips leads with isPurged === true and does 0 consultation_leads upserts", async () => {
    const res = await reconcileConsultationMirror({ days: 3, max: 10 });
    expect(mockConsultationLeadsUpsert).not.toHaveBeenCalled();
    expect(res.filled).toBe(0);
  });

  it("captureServerError in leadVault contains no raw customer name or phone in arguments", async () => {
    const piiName = "비밀이름";
    const piiPhone = "010-9999-8888";
    const hugeData = {
      name: piiName,
      phone: piiPhone,
      big: "y".repeat(600 * 1024),
    };
    await leadVaultModule.buildVaultRow("pii-test-id", hugeData, "inline");
    expect(mockCaptureServerError).toHaveBeenCalled();
    const calls = mockCaptureServerError.mock.calls;
    for (const call of calls) {
      const serialized = JSON.stringify(call);
      expect(serialized).not.toContain(piiName);
      expect(serialized).not.toContain(piiPhone);
    }
  });
});
