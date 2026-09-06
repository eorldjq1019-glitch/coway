import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  computeCutoffDate,
  runLeadRetentionPurge,
  resolveRetentionDays,
  purgeAuditLogs,
} from "./db/retention.js";

const mockBatchSet = vi.fn();
const mockBatchDelete = vi.fn();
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
      orderBy: vi.fn().mockReturnThis(),
      startAfter: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: mockGet,
      add: mockAdd,
    })),
    batch: vi.fn(() => ({
      set: mockBatchSet,
      delete: mockBatchDelete,
      commit: mockBatchCommit,
    })),
  },
}));

describe("HOTFIX13-A & C: Retention Policy & Pagination Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. 기준일 계산: retentionDays 기준 과거 시점 정확 계산", () => {
    const now = new Date("2026-09-03T12:00:00.000Z");
    const cutoff365 = computeCutoffDate(365, now);
    expect(Math.round((now.getTime() - cutoff365.getTime()) / 86400000)).toBe(365);
  });

  it("2. resolveRetentionDays: 계약 건 1826일, 일반 365일", () => {
    expect(resolveRetentionDays({ status: "installed" })).toBe(1826);
    expect(resolveRetentionDays({ status: "completed" })).toBe(1826);
    expect(resolveRetentionDays({ contractNumber: "CW-2026" })).toBe(1826);
    expect(resolveRetentionDays({ status: "new" })).toBe(365);
    expect(resolveRetentionDays(null)).toBe(365);
  });

  it("3. 보유기간 초과 일반 리드 파기: 마스킹 및 비식별화 처리", async () => {
    const expiredDoc = {
      id: "lead-old",
      ref: { id: "lead-old" },
      data: () => ({
        name: "홍길동",
        phone: "01012345678",
        email: "h@c.test",
        createdAt: new Date(Date.now() - 400 * 86400000),
        isPurged: false,
      }),
    };
    mockGet.mockResolvedValueOnce({ docs: [expiredDoc] });
    const result = await runLeadRetentionPurge("auto_test", 365);
    expect(result.processedCount).toBe(1);
    expect(mockBatchSet).toHaveBeenCalledWith(expiredDoc.ref, expect.objectContaining({ isPurged: true }), { merge: true });
  });

  it("4. 5년 미만 계약 건은 제외, 5년 초과는 파기", async () => {
    const contractUnder5Years = {
      id: "c-rec",
      ref: { id: "c-rec" },
      data: () => ({ name: "고객1", status: "installed", createdAt: new Date(Date.now() - 400 * 86400000), isPurged: false }),
    };
    const contractOver5Years = {
      id: "c-old",
      ref: { id: "c-old" },
      data: () => ({ name: "고객2", status: "installed", createdAt: new Date(Date.now() - 2000 * 86400000), isPurged: false }),
    };
    mockGet.mockResolvedValueOnce({ docs: [contractUnder5Years, contractOver5Years] });
    const result = await runLeadRetentionPurge("auto_test", 365);
    expect(result.processedCount).toBe(1);
    expect(mockBatchSet).not.toHaveBeenCalledWith(contractUnder5Years.ref, expect.anything(), expect.anything());
    expect(mockBatchSet).toHaveBeenCalledWith(contractOver5Years.ref, expect.objectContaining({ isPurged: true }), { merge: true });
  });

  it("5. 커서 페이지네이션: 계약 건 120건 뒤 만료 비계약 리드 1건 정상 파기", async () => {
    const round1Docs = Array.from({ length: 100 }, (_, i) => ({
      id: `contract-r1-${i}`,
      ref: { id: `contract-r1-${i}` },
      data: () => ({ status: "installed", createdAt: new Date(Date.now() - 400 * 86400000), isPurged: false }),
    }));
    const round2Docs = [
      ...Array.from({ length: 20 }, (_, i) => ({
        id: `contract-r2-${i}`,
        ref: { id: `contract-r2-${i}` },
        data: () => ({ status: "installed", createdAt: new Date(Date.now() - 400 * 86400000), isPurged: false }),
      })),
      {
        id: "lead-expired-target",
        ref: { id: "lead-expired-target" },
        data: () => ({ status: "in-progress", createdAt: new Date(Date.now() - 400 * 86400000), isPurged: false }),
      },
    ];

    mockGet.mockResolvedValueOnce({ docs: round1Docs }).mockResolvedValueOnce({ docs: round2Docs });

    const result = await runLeadRetentionPurge("auto_test", 365);
    expect(result.processedCount).toBe(1);
    expect(mockBatchSet).toHaveBeenCalledWith(
      expect.objectContaining({ id: "lead-expired-target" }),
      expect.objectContaining({ isPurged: true }),
      { merge: true }
    );
  });

  it("6. purgeAuditLogs: 365일 초과 감사로그 삭제 및 retention_runs 기록", async () => {
    const expiredLogDoc = {
      id: "log-366",
      ref: { id: "log-366" },
      data: () => ({ action: "intake.read", createdAt: new Date(Date.now() - 366 * 86400000) }),
    };

    mockGet.mockResolvedValueOnce({ docs: [expiredLogDoc] });

    const deleted = await purgeAuditLogs();
    expect(deleted).toBe(1);
    expect(mockBatchDelete).toHaveBeenCalledWith(expiredLogDoc.ref);
    expect(mockBatchCommit).toHaveBeenCalled();

    // retention_runs 기록 확인 (순환 방지)
    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "audit_logs_purge",
        retentionDays: 365,
        processedCount: 1,
      })
    );
  });
});


