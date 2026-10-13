import { describe, it, expect } from "vitest";
import { computeAgentPerformanceMetrics } from "./db/analyticsLeads.js";

describe("상담원 응답 지표 — 데이터 없음", () => {
  it("배정됐지만 firstContactAt 없음 → null (15·100 아님)", () => {
    const leads = [{ id: "l1", assigneeId: "a1", leadStage: "new", createdAt: new Date() }];
    const [row] = computeAgentPerformanceMetrics(leads, [{ openId: "a1", name: "A" }]);
    expect(row.assignedCount).toBe(1);
    expect(row.avgResponseMinutes).toBeNull();
    expect(row.slaComplianceRate).toBeNull();
  });
});
