import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  computeCutoffDate,
  runLeadRetentionPurge,
} from "./db/retention.js";

const mockBatchSet = vi.fn();
const mockBatchCommit = vi.fn().mockResolvedValue(undefined);
const mockAdd = vi.fn().mockResolvedValue({ id: "run-123" });
const mockGet = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        get: vi.fn().mockResolvedValue({ exists: true, data: () => ({ retentionDays: 365 }) }),
        set: vi.fn().mockResolvedValue(undefined),
      })),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: mockGet,
      add: mockAdd,
    })),
    batch: vi.fn(() => ({
      set: mockBatchSet,
      commit: mockBatchCommit,
    })),
  },
}));

describe("M9: Lead Retention & PIPA Purge Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. 기준일 계산: retentionDays 기준 과거 시점 정확 계산", () => {
    const fixedNow = new Date("2026-09-03T12:00:00.000Z");
    const cutoff365 = computeCutoffDate(365, fixedNow);
    const diffMs = fixedNow.getTime() - cutoff365.getTime();
    const diffDays = Math.round(diffMs / (24 * 60 * 60 * 1000));

    expect(diffDays).toBe(365);
  });

  it("2. 보유기간 초과 리드 파기: 365일 초과 리드는 마스킹 및 비식별화 처리", async () => {
    const expiredDoc = {
      id: "lead-old",
      ref: { id: "lead-old" },
      data: () => ({
        name: "홍길동",
        phone: "01012345678",
        email: "hong@example.com",
        isPurged: false,
      }),
    };

    mockGet.mockResolvedValueOnce({
      docs: [expiredDoc],
    });

    const result = await runLeadRetentionPurge("auto_test", 365);

    expect(result.processedCount).toBe(1);
    expect(mockBatchSet).toHaveBeenCalledWith(
      expiredDoc.ref,
      expect.objectContaining({
        name: "***",
        phone: "010-****-****",
        email: "***@***.***",
        isPurged: true,
      }),
      { merge: true }
    );
    expect(mockBatchCommit).toHaveBeenCalled();
  });

  it("3. 이미 파기된 건은 중복 처리 제외", async () => {
    const alreadyPurgedDoc = {
      id: "lead-purged",
      ref: { id: "lead-purged" },
      data: () => ({
        name: "***",
        isPurged: true,
      }),
    };

    mockGet.mockResolvedValueOnce({
      docs: [alreadyPurgedDoc],
    });

    const result = await runLeadRetentionPurge("auto_test", 365);

    expect(result.processedCount).toBe(0);
    expect(mockBatchSet).not.toHaveBeenCalled();
  });
});
