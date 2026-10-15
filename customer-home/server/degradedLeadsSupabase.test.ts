import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  isFirestoreOutageError,
  saveFailoverLeadToSupabase,
  saveDegradedLead,
  withDegradedIntake,
} from "./db/degradedLeads.js";

// Mocks
const mockDocSet = vi.fn();
const mockDocRef = { set: mockDocSet };
const mockCollection = vi.fn().mockReturnValue({
  doc: vi.fn().mockReturnValue(mockDocRef),
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => mockCollection(col),
  },
}));

const mockCaptureServerError = vi.fn();
vi.mock("./_core/monitoring.js", () => ({
  captureServerError: (...args: any[]) => mockCaptureServerError(...args),
}));

vi.mock("./db/leadCrypto.js", () => ({
  encryptLeadField: vi.fn((plain: string) => `enc:opaque_ciphertext_${plain.length}`),
  computePhoneHash: vi.fn((phone: string) => `hash:${phone}`),
}));

const mockSupabaseUpsert = vi.fn();
let mockIsSupabaseConfigured = true;

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => mockIsSupabaseConfigured,
  getSupabaseClient: () => ({
    from: () => ({
      upsert: (...args: any[]) => mockSupabaseUpsert(...args),
    }),
  }),
}));

describe("degradedLeadsSupabase", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsSupabaseConfigured = true;
    mockDocSet.mockResolvedValue({ writeTime: {} });
    mockSupabaseUpsert.mockResolvedValue({ data: [{}], error: null });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("isFirestoreOutageError", () => {
    it("recognizes code 14 UNAVAILABLE as outage", () => {
      expect(isFirestoreOutageError({ code: 14, message: "Service Unavailable" })).toBe(true);
      expect(isFirestoreOutageError({ message: "14 UNAVAILABLE: backend down" })).toBe(true);
    });

    it("recognizes code 4 DEADLINE_EXCEEDED as outage", () => {
      expect(isFirestoreOutageError({ code: 4, message: "Deadline exceeded" })).toBe(true);
      expect(isFirestoreOutageError({ message: "4 DEADLINE_EXCEEDED" })).toBe(true);
    });

    it("recognizes quota errors as outage", () => {
      expect(isFirestoreOutageError({ code: 8, message: "Quota exceeded" })).toBe(true);
      expect(isFirestoreOutageError({ message: "RESOURCE_EXHAUSTED" })).toBe(true);
    });

    it("returns false for code 3 INVALID_ARGUMENT", () => {
      expect(isFirestoreOutageError({ code: 3, message: "INVALID_ARGUMENT" })).toBe(false);
      expect(isFirestoreOutageError(new Error("Invalid value"))).toBe(false);
    });
  });

  describe("Supabase failover lead saving", () => {
    const sampleInput = {
      idempotencyKey: "test-uuid-1234",
      name: "홍길동",
      phone: "010-1234-5678",
      source: "showroom",
      planJson: { monthlyTotal: 35000 },
    };
    const sampleMeta = { ipHash: "hash-ip-1" };

    it("Supabase configured + upsert success + Firestore set fail -> success & degraded true", async () => {
      mockSupabaseUpsert.mockResolvedValue({ data: [{}], error: null });
      mockDocSet.mockRejectedValue(new Error("Firestore completely dead"));

      const run = vi.fn().mockRejectedValue({ code: 14, message: "14 UNAVAILABLE" });
      const result = await withDegradedIntake(sampleInput, sampleMeta, run);

      expect(result).toEqual({ id: "test-uuid-1234", degraded: true });
      expect(mockSupabaseUpsert).toHaveBeenCalledTimes(1);
      expect(mockDocSet).toHaveBeenCalledTimes(1);
    });

    it("Supabase configured + upsert error + Firestore success -> success", async () => {
      mockSupabaseUpsert.mockResolvedValue({ data: null, error: new Error("Supabase network error") });
      mockDocSet.mockResolvedValue({ writeTime: {} });

      const run = vi.fn().mockRejectedValue({ code: 8, message: "RESOURCE_EXHAUSTED" });
      const result = await withDegradedIntake(sampleInput, sampleMeta, run);

      expect(result).toEqual({ id: "test-uuid-1234", degraded: true });
      expect(mockSupabaseUpsert).toHaveBeenCalledTimes(1);
      expect(mockDocSet).toHaveBeenCalledTimes(1);
    });

    it("Both fail -> rethrows original error", async () => {
      mockSupabaseUpsert.mockResolvedValue({ data: null, error: new Error("Supabase down") });
      mockDocSet.mockRejectedValue(new Error("Firestore dead"));

      const originalError = { code: 14, message: "UNAVAILABLE" };
      const run = vi.fn().mockRejectedValue(originalError);

      await expect(withDegradedIntake(sampleInput, sampleMeta, run)).rejects.toEqual(originalError);
    });

    it("Supabase not configured -> upsert 0 calls, Firestore only", async () => {
      mockIsSupabaseConfigured = false;
      mockDocSet.mockResolvedValue({ writeTime: {} });

      const run = vi.fn().mockRejectedValue({ code: 14, message: "14 UNAVAILABLE" });
      const result = await withDegradedIntake(sampleInput, sampleMeta, run);

      expect(result).toEqual({ id: "test-uuid-1234", degraded: true });
      expect(mockSupabaseUpsert).toHaveBeenCalledTimes(0);
      expect(mockDocSet).toHaveBeenCalledTimes(1);
    });

    it("Upsert takes 6s -> aborts at 5s timeout and relies on Firestore result", async () => {
      vi.useFakeTimers();

      mockSupabaseUpsert.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ data: [{}], error: null }), 6000))
      );
      mockDocSet.mockResolvedValue({ writeTime: {} });

      const savePromise = saveDegradedLead(sampleInput, sampleMeta);

      await vi.advanceTimersByTimeAsync(5100);

      const res = await savePromise;
      expect(res.supabase).toBe(false);
      expect(res.firestore).toBe(true);
    });

    it("Upsert row does NOT contain plain text name or phone (only payload_enc)", async () => {
      await saveDegradedLead(sampleInput, sampleMeta);

      expect(mockSupabaseUpsert).toHaveBeenCalledTimes(1);
      const passedRow = mockSupabaseUpsert.mock.calls[0][0];

      expect(passedRow).toBeDefined();
      expect(passedRow.id).toBe("test-uuid-1234");
      expect(passedRow.payload_enc).toContain("enc:");
      expect(passedRow.name).toBeUndefined();
      expect(passedRow.phone).toBeUndefined();
      expect(JSON.stringify(passedRow)).not.toContain("홍길동");
      expect(JSON.stringify(passedRow)).not.toContain("010-1234-5678");
    });

    it("Code 3 INVALID_ARGUMENT does NOT trigger failover intake", async () => {
      const run = vi.fn().mockRejectedValue({ code: 3, message: "INVALID_ARGUMENT" });

      await expect(withDegradedIntake(sampleInput, sampleMeta, run)).rejects.toEqual({
        code: 3,
        message: "INVALID_ARGUMENT",
      });

      expect(mockSupabaseUpsert).toHaveBeenCalledTimes(0);
      expect(mockDocSet).toHaveBeenCalledTimes(0);
    });
  });
});
