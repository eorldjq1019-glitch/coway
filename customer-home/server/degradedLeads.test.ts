import { describe, it, expect, vi, beforeEach } from "vitest";
import { isFirestoreQuotaError, saveDegradedLead, withDegradedIntake } from "./db/degradedLeads.js";

// Mock dependencies
const mockDocSet = vi.fn();
const mockDocGet = vi.fn();
const mockDocRef = {
  set: mockDocSet,
  get: mockDocGet,
};
const mockCollectionDoc = vi.fn().mockReturnValue(mockDocRef);
const mockCollectionWhere = vi.fn();
const mockCollection = vi.fn().mockReturnValue({
  doc: mockCollectionDoc,
  where: mockCollectionWhere,
});
const mockRunTransaction = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => mockCollection(col),
    runTransaction: (...args: any[]) => mockRunTransaction(...args),
  },
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("./db/leadCrypto.js", () => ({
  encryptLeadField: vi.fn((plain: string) => `enc:${plain}`),
  computePhoneHash: vi.fn((phone: string) => `hash:${phone}`),
}));

describe("degradedLeads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDocSet.mockResolvedValue({ writeTime: {} });
  });

  describe("isFirestoreQuotaError", () => {
    it("recognizes code 8 error", () => {
      expect(isFirestoreQuotaError({ code: 8, message: "anything" })).toBe(true);
    });

    it("recognizes RESOURCE_EXHAUSTED in message", () => {
      expect(isFirestoreQuotaError({ message: "8 RESOURCE_EXHAUSTED: Quota exceeded." })).toBe(true);
      expect(isFirestoreQuotaError(new Error("RESOURCE_EXHAUSTED"))).toBe(true);
    });

    it("recognizes Quota exceeded in message", () => {
      expect(isFirestoreQuotaError({ message: "Quota exceeded for read requests." })).toBe(true);
    });

    it("returns false for other errors", () => {
      expect(isFirestoreQuotaError({ code: 3, message: "INVALID_ARGUMENT" })).toBe(false);
      expect(isFirestoreQuotaError(new Error("Some other error"))).toBe(false);
      expect(isFirestoreQuotaError(null)).toBe(false);
      expect(isFirestoreQuotaError(undefined)).toBe(false);
    });
  });

  describe("saveDegradedLead", () => {
    it("saves lead without website and without reading, encrypting payload", async () => {
      const input = {
        idempotencyKey: "test-uuid-1234",
        name: "홍길동",
        phone: "010-1234-5678",
        website: "http://bot.trap",
        source: "home_tour",
        preferredAt: new Date("2026-10-20T10:00:00.000Z"),
      };

      await saveDegradedLead(input, { ipHash: "ip-hash-abc" });

      expect(mockCollection).toHaveBeenCalledWith("degradedLeads");
      expect(mockCollectionDoc).toHaveBeenCalledWith("test-uuid-1234");
      expect(mockDocSet).toHaveBeenCalledTimes(1);

      // Verify no read operations were called
      expect(mockDocGet).toHaveBeenCalledTimes(0);
      expect(mockCollectionWhere).toHaveBeenCalledTimes(0);
      expect(mockRunTransaction).toHaveBeenCalledTimes(0);

      const setArg = mockDocSet.mock.calls[0][0];
      expect(setArg.status).toBe("pending");
      expect(setArg.phoneHash).toBe("hash:01012345678");
      expect(setArg.source).toBe("home_tour");
      expect(setArg.ipHash).toBe("ip-hash-abc");
      expect(setArg.name).toBeUndefined(); // Plaintext name NOT in root
      expect(setArg.phone).toBeUndefined(); // Plaintext phone NOT in root
      expect(setArg.website).toBeUndefined(); // website excluded

      // Verify payloadEnc is encrypted JSON string without website
      expect(setArg.payloadEnc).toMatch(/^enc:/);
      const parsed = JSON.parse(setArg.payloadEnc.replace("enc:", ""));
      expect(parsed.name).toBe("홍길동");
      expect(parsed.phone).toBe("010-1234-5678");
      expect(parsed.website).toBeUndefined();
      expect(parsed.preferredAt).toBe("2026-10-20T10:00:00.000Z");
    });

    it("throws if idempotencyKey is invalid or missing", async () => {
      await expect(saveDegradedLead({ name: "홍길동" }, {})).rejects.toThrow();
      await expect(saveDegradedLead({ idempotencyKey: "   " }, {})).rejects.toThrow();
      expect(mockDocSet).toHaveBeenCalledTimes(0);
    });
  });

  describe("withDegradedIntake", () => {
    it("returns run result directly when run succeeds", async () => {
      const run = vi.fn().mockResolvedValue({ id: "real-id", portalToken: "token" });
      const result = await withDegradedIntake({ idempotencyKey: "k1" }, {}, run);

      expect(result).toEqual({ id: "real-id", portalToken: "token" });
      expect(mockDocSet).toHaveBeenCalledTimes(0);
    });

    it("handles code 8 error: sets degraded lead 1 time, returns degraded true and id", async () => {
      const quotaErr = { code: 8, message: "8 RESOURCE_EXHAUSTED: Quota exceeded." };
      const run = vi.fn().mockRejectedValue(quotaErr);

      const input = { idempotencyKey: "idemp-888", name: "테스터", phone: "010-9999-8888" };
      const result = await withDegradedIntake(input, { ipHash: "ip-1" }, run);

      expect(result).toEqual({ id: "idemp-888", degraded: true });
      expect(mockDocSet).toHaveBeenCalledTimes(1);
      expect(mockDocGet).toHaveBeenCalledTimes(0);
      expect(mockRunTransaction).toHaveBeenCalledTimes(0);
    });

    it("handles error with message 'Quota exceeded': sets lead and returns degraded true", async () => {
      const quotaErr = new Error("Quota exceeded for read requests.");
      const run = vi.fn().mockRejectedValue(quotaErr);

      const input = { idempotencyKey: "idemp-777", name: "테스터" };
      const result = await withDegradedIntake(input, {}, run);

      expect(result).toEqual({ id: "idemp-777", degraded: true });
      expect(mockDocSet).toHaveBeenCalledTimes(1);
    });

    it("re-throws non-quota errors (e.g. code 3) without setting lead", async () => {
      const err = { code: 3, message: "INVALID_ARGUMENT" };
      const run = vi.fn().mockRejectedValue(err);

      await expect(withDegradedIntake({ idempotencyKey: "k1" }, {}, run)).rejects.toEqual(err);
      expect(mockDocSet).toHaveBeenCalledTimes(0);
    });

    it("re-throws original quota error if idempotencyKey is missing", async () => {
      const quotaErr = { code: 8, message: "RESOURCE_EXHAUSTED" };
      const run = vi.fn().mockRejectedValue(quotaErr);

      await expect(withDegradedIntake({}, {}, run)).rejects.toEqual(quotaErr);
      expect(mockDocSet).toHaveBeenCalledTimes(0);
    });

    it("re-throws original quota error if set fails", async () => {
      const quotaErr = { code: 8, message: "RESOURCE_EXHAUSTED" };
      const run = vi.fn().mockRejectedValue(quotaErr);
      mockDocSet.mockRejectedValueOnce(new Error("Network write error"));

      await expect(withDegradedIntake({ idempotencyKey: "k-err" }, {}, run)).rejects.toEqual(quotaErr);
      expect(mockDocSet).toHaveBeenCalledTimes(1);
    });
  });
});
