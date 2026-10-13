import { describe, it, expect, vi, beforeEach } from "vitest";
import { computeMetricsFromDocs, getOpsLiveMetrics, clearMetricsCache } from "./db/metrics.js";

const mockCollection = vi.fn();
vi.mock("./_core/firestore.js", () => ({ firestore: { collection: (name: string) => mockCollection(name) } }));
vi.mock("./_core/monitoring.js", () => ({ captureServerError: vi.fn() }));

describe("FX-DASH1: 담당 필드 두 개 모두 인식 + 조회 오류 노출", () => {
  beforeEach(() => {
    clearMetricsCache();
    vi.clearAllMocks();
  });

  it("assigneeId·assignedToUserId 어느 쪽이든 배정으로 센다", () => {
    const now = new Date("2026-09-04T15:00:00+09:00");
    const at = new Date(now.getTime() - 120 * 60 * 1000);
    const docs = [
      { id: "a", leadStage: "lead_received", assigneeId: "u1", createdAt: at },
      { id: "b", leadStage: "lead_received", assignedToUserId: "u2", createdAt: at },
      { id: "c", leadStage: "lead_received", createdAt: at },
    ];
    const m = computeMetricsFromDocs(docs, [], now);
    expect(m.todayAssigned).toBe(2);
    expect(m.goldenTimeViolations).toBe(1);
  });

  it("firestore 조회가 throw 하면 0 으로 숨기지 않고 throw 한다", async () => {
    mockCollection.mockImplementation(() => {
      const q: any = {
        where: vi.fn(() => q),
        orderBy: vi.fn(() => q),
        limit: vi.fn(() => q),
        get: vi.fn().mockRejectedValue(new Error("boom")),
      };
      return q;
    });
    await expect(getOpsLiveMetrics(true)).rejects.toThrow("boom");
  });
});
