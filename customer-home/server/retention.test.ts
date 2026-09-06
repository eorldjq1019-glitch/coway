import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  computeCutoffDate,
  runLeadRetentionPurge,
  resolveRetentionDays,
  CONTRACT_RETENTION_DAYS,
  DEFAULT_GENERAL_RETENTION_DAYS,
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

describe("HOTFIX13-A: Lead Retention & 5-Year Contract Policy Tests", () => {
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

  it("2. resolveRetentionDays: 계약 건(installed/completed/contractNumber) 1826일, 일반 365일", () => {
    expect(resolveRetentionDays({ status: "installed" })).toBe(1826);
    expect(resolveRetentionDays({ status: "completed" })).toBe(1826);
    expect(resolveRetentionDays({ leadStage: "installed" })).toBe(1826);
    expect(resolveRetentionDays({ contractNumber: "CW-2026-001" })).toBe(1826);

    expect(resolveRetentionDays({ status: "new" })).toBe(365);
    expect(resolveRetentionDays({ status: "in-progress" })).toBe(365);
    expect(resolveRetentionDays(null)).toBe(365);
    expect(resolveRetentionDays({}, 180)).toBe(180);
  });

  it("3. 보유기간 초과 일반 리드 파기: 365일 초과 리드는 마스킹 및 비식별화 처리", async () => {
    const expiredDoc = {
      id: "lead-old",
      ref: { id: "lead-old" },
      data: () => ({
        name: "홍길동",
        phone: "01012345678",
        email: "hong@example.com",
        createdAt: new Date(Date.now() - 400 * 24 * 60 * 60 * 1000),
        isPurged: false,
      }),
    };

    mockGet.mockResolvedValueOnce({ docs: [expiredDoc] });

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

  it("4. (c) 5년 미만 계약 건은 retention-purge에서 제외, 5년 초과는 파기", async () => {
    const contractUnder5Years = {
      id: "contract-recent",
      ref: { id: "contract-recent" },
      data: () => ({
        name: "계약고객1",
        phone: "01011112222",
        status: "installed",
        contractNumber: "CW-2025-100",
        createdAt: new Date(Date.now() - 400 * 24 * 60 * 60 * 1000), // 400일 전 (1년 경과, 5년 미만)
        isPurged: false,
      }),
    };

    const contractOver5Years = {
      id: "contract-old",
      ref: { id: "contract-old" },
      data: () => ({
        name: "계약고객2",
        phone: "01033334444",
        status: "completed",
        contractNumber: "CW-2020-001",
        createdAt: new Date(Date.now() - 2000 * 24 * 60 * 60 * 1000), // 2000일 전 (5년=1826일 초과)
        isPurged: false,
      }),
    };

    mockGet.mockResolvedValueOnce({
      docs: [contractUnder5Years, contractOver5Years],
    });

    const result = await runLeadRetentionPurge("auto_test", 365);

    // 5년 미만은 제외되고 5년 초과 건만 1건 처리
    expect(result.processedCount).toBe(1);
    expect(mockBatchSet).not.toHaveBeenCalledWith(contractUnder5Years.ref, expect.anything(), expect.anything());
    expect(mockBatchSet).toHaveBeenCalledWith(
      contractOver5Years.ref,
      expect.objectContaining({
        isPurged: true,
        purgedReason: expect.stringContaining("1826일"),
      }),
      { merge: true }
    );
  });

  it("5. 이미 파기된 건은 중복 처리 제외", async () => {
    const alreadyPurgedDoc = {
      id: "lead-purged",
      ref: { id: "lead-purged" },
      data: () => ({
        name: "***",
        isPurged: true,
      }),
    };

    mockGet.mockResolvedValueOnce({ docs: [alreadyPurgedDoc] });

    const result = await runLeadRetentionPurge("auto_test", 365);

    expect(result.processedCount).toBe(0);
    expect(mockBatchSet).not.toHaveBeenCalled();
  });
});

