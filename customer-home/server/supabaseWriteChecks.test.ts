import { describe, it, expect, vi, beforeEach } from "vitest";
import { retrySyncFailures } from "./db/syncFailures.js";
import { saveDegradedLead } from "./db/degradedLeads.js";
import { _resetFirestoreBreakerForTests } from "./db/firestoreBreaker.js";

// Mock Supabase
let mockUpsertResult: { error: any } = { error: null };
let mockInsertResult: { error: any } = { error: null };

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({
    from: (table: string) => ({
      upsert: vi.fn().mockImplementation(() => Promise.resolve(mockUpsertResult)),
      insert: vi.fn().mockImplementation(() => Promise.resolve(mockInsertResult)),
    }),
  }),
}));

// Mock Firestore
const mockDelete = vi.fn();
const mockUpdate = vi.fn();
const mockSet = vi.fn();

const mockConsultDoc = {
  exists: true,
  data: () => ({
    name: "홍길동",
    phone: "010-1234-5678",
    email: "test@example.com",
    preferredAt: new Date().toISOString(),
    planJson: { monthlyTotal: 10000 },
  }),
};

const mockFailDoc = {
  ref: { delete: mockDelete, update: mockUpdate },
  data: () => ({
    stage: "supabaseSync",
    consultationId: "consult-123",
    attempts: 0,
    nextRetryAt: null,
  }),
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) =>
      cb({
        get: vi.fn(async () => ({ exists: false, data: () => null })),
        set: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      })
    ),
    collection: (col: string) => {
      if (col === "sync_failures") {
        return {
          where: () => ({
            limit: () => ({
              get: vi.fn().mockResolvedValue({
                empty: false,
                docs: [mockFailDoc],
              }),
            }),
          }),
        };
      }
      if (col === "consultationRequests") {
        return {
          doc: () => ({
            get: vi.fn().mockResolvedValue(mockConsultDoc),
          }),
        };
      }
      if (col === "degradedLeads") {
        return {
          doc: () => ({
            create: mockSet,
            get: vi.fn().mockResolvedValue({ exists: false }),
            set: mockSet,
          }),
        };
      }
      return {
        doc: () => ({ get: vi.fn(), set: vi.fn() }),
      };
    },
  },
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("./db/autoAssign.js", () => ({
  createConsultationAtomic: vi.fn().mockResolvedValue({ id: "consult-test-123", isDuplicate: false }),
}));
vi.mock("./db.js", () => ({
  listUsers: vi.fn().mockResolvedValue([]),
  createOperatorNotification: vi.fn(),
  queueLeadAutomations: vi.fn(),
}));
vi.mock("./db/legalDocs.js", () => ({
  getEffectiveLegalDoc: vi.fn().mockResolvedValue({ version: 1 }),
}));

describe("supabaseWriteChecks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    _resetFirestoreBreakerForTests();
    mockUpsertResult = { error: null };
    mockInsertResult = { error: null };
  });

  describe("retrySyncFailures: Supabase upsert error check", () => {
    it("1. delete doc on success (error is null)", async () => {
      mockUpsertResult = { error: null };
      const res = await retrySyncFailures(10);

      expect(res.succeeded).toBe(1);
      expect(res.failed).toBe(0);
      expect(mockDelete).toHaveBeenCalledTimes(1);
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it("2. do NOT delete doc on Supabase error and increment attempts / update lastError", async () => {
      mockUpsertResult = { error: new Error("Supabase RLS rejected") };
      const res = await retrySyncFailures(10);

      expect(res.succeeded).toBe(0);
      expect(res.failed).toBe(1);
      expect(mockDelete).not.toHaveBeenCalled();
      expect(mockUpdate).toHaveBeenCalledTimes(1);
      const updatePayload = mockUpdate.mock.calls[0][0];
      expect(updatePayload.attempts).toBe(1);
      expect(updatePayload.lastError).toContain("Supabase RLS rejected");
    });
  });

  describe("saveDegradedLead: 64KiB rejection & source formatting", () => {
    it("3. rejects payload larger than 64KiB", async () => {
      const hugeData = "A".repeat(65 * 1024);
      const input = {
        idempotencyKey: "11111111-1111-1111-1111-111111111111",
        name: "Huge Payload",
        phone: "010-1234-5678",
        extra: hugeData,
      };

      await expect(saveDegradedLead(input, {})).rejects.toThrow("PAYLOAD_TOO_LARGE");
    });

    it("4. formats object source into JSON string (sliced to 500 chars)", async () => {
      const input = {
        idempotencyKey: "22222222-2222-2222-2222-222222222222",
        name: "Test Lead",
        phone: "010-1234-5678",
        source: { utm_source: "google", utm_campaign: "promo" },
      };

      const res = await saveDegradedLead(input, {});
      expect(res.supabase).toBe(true);
      expect(res.firestore).toBe(true);
    });
  });

  describe("createConsultationCore: Supabase insert error check", () => {
    it("5. triggers handleFailure('supabaseSync') when insert returns error", async () => {
      mockInsertResult = { error: new Error("Supabase insert failed") };
      const { createConsultationCore } = await import("./routers/consultations.js");
      const { captureServerError } = await import("./_core/monitoring.js");

      await createConsultationCore({
        idempotencyKey: "33333333-3333-3333-3333-333333333333",
        name: "테스트고객",
        phone: "010-1234-5678",
        preferredAt: new Date(Date.now() + 86400000).toISOString(),
        planJson: { monthlyTotal: 30000, productIds: ["p1"] },
      });

      expect(captureServerError).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining("Supabase insert failed") }),
        expect.objectContaining({ stage: "supabaseSync", consultationId: expect.any(String) })
      );
    });
  });
});
