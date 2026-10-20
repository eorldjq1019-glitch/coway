import { describe, it, expect, vi, beforeEach } from "vitest";

const mockDocSet = vi.fn().mockResolvedValue({ writeTime: {} });
const mockDocRef = { set: mockDocSet };
const mockCollection = vi.fn().mockReturnValue({
  doc: vi.fn().mockReturnValue(mockDocRef),
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => mockCollection(col),
  },
}));

vi.mock("./_core/env.js", () => ({
  ENV: {
    upstashRedisRestUrl: "https://mock-redis.upstash.io",
    upstashRedisRestToken: "mock-token",
  },
}));

const mockCaptureServerError = vi.fn();
vi.mock("./_core/monitoring.js", () => ({
  captureServerError: (...args: any[]) => mockCaptureServerError(...args),
}));

vi.mock("./db/leadCrypto.js", () => ({
  encryptLeadField: vi.fn((plain: string) => `enc:${plain}`),
  computePhoneHash: vi.fn((phone: string) => `hash:${phone}`),
}));

const mockTripFirestoreBreaker = vi.fn().mockResolvedValue(undefined);
vi.mock("./db/firestoreBreaker.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/firestoreBreaker.js")>();
  return {
    ...actual,
    isFirestoreBreakerOpen: vi.fn().mockResolvedValue(false),
    tripFirestoreBreaker: (...args: any[]) => mockTripFirestoreBreaker(...args),
  };
});

import { withDegradedIntake } from "./db/degradedLeads.js";
import { isFirestoreIndexError } from "./db/firestoreBreaker.js";

describe("IDX1 - degradedLeads index error handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDocSet.mockResolvedValue({ writeTime: {} });
    mockTripFirestoreBreaker.mockResolvedValue(undefined);
  });

  describe("isFirestoreIndexError", () => {
    it("recognizes code 9 with index message", () => {
      const err = {
        code: 9,
        message: "FAILED_PRECONDITION: The query requires an index. You can create it here: https://...",
      };
      expect(isFirestoreIndexError(err)).toBe(true);
    });

    it("recognizes string code '9' with 'requires an index'", () => {
      const err = { code: "9", message: "requires an index" };
      expect(isFirestoreIndexError(err)).toBe(true);
    });

    it("returns false for non-index errors", () => {
      expect(isFirestoreIndexError({ code: 8, message: "RESOURCE_EXHAUSTED" })).toBe(false);
      expect(isFirestoreIndexError({ code: 9, message: "Other precondition failed" })).toBe(false);
      expect(isFirestoreIndexError(new Error("Generic"))).toBe(false);
      expect(isFirestoreIndexError(null)).toBe(false);
    });
  });

  describe("withDegradedIntake error handling", () => {
    it("인덱스 오류 → saveDegradedLead 1회·tripFirestoreBreaker 0회·응답 degraded", async () => {
      const indexErr = {
        code: 9,
        message: "FAILED_PRECONDITION: The query requires an index. https://console.firebase.google.com/...",
      };
      const run = vi.fn().mockRejectedValue(indexErr);
      const input = { idempotencyKey: "test-idx-lead-1", name: "고객A", phone: "010-1234-5678" };

      const res = await withDegradedIntake(input, { ipHash: "ip-1" }, run);

      expect(res).toEqual({ id: "test-idx-lead-1", degraded: true });
      expect(mockDocSet).toHaveBeenCalledTimes(1);
      expect(mockTripFirestoreBreaker).toHaveBeenCalledTimes(0);
      expect(mockCaptureServerError).toHaveBeenCalledWith(
        indexErr,
        expect.objectContaining({ stage: "consultations.missingIndex" })
      );
    });

    it("할당량 오류 → 기존대로 차단기 1회", async () => {
      const quotaErr = { code: 8, message: "RESOURCE_EXHAUSTED: Quota exceeded" };
      const run = vi.fn().mockRejectedValue(quotaErr);
      const input = { idempotencyKey: "test-quota-lead-2", name: "고객B", phone: "010-2345-6789" };

      const res = await withDegradedIntake(input, { ipHash: "ip-2" }, run);

      expect(res).toEqual({ id: "test-quota-lead-2", degraded: true });
      expect(mockDocSet).toHaveBeenCalledTimes(1);
      expect(mockTripFirestoreBreaker).toHaveBeenCalledTimes(1);
    });

    it("그 외 오류 → 그대로 throw(보관 0회)", async () => {
      const genericErr = new Error("NETWORK_DOWN");
      const run = vi.fn().mockRejectedValue(genericErr);
      const input = { idempotencyKey: "test-fail-lead-3", name: "고객C" };

      await expect(withDegradedIntake(input, {}, run)).rejects.toThrow("NETWORK_DOWN");
      expect(mockDocSet).toHaveBeenCalledTimes(0);
      expect(mockTripFirestoreBreaker).toHaveBeenCalledTimes(0);
    });
  });
});
