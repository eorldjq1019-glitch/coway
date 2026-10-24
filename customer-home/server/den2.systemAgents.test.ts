import { describe, expect, it } from "vitest";
import { computeOpsDashboard } from "./db/opsDashboard.js";

describe("PL-DEN2: 상담원 순위에서 QA·시스템 계정 제외", () => {
  const defaultRange = { from: "2026-10-15", to: "2026-10-15" };

  it("QA 점검 계정(qa-system-*) 및 systemAccount 계정은 상담원 순위에서 제외되고 일반 상담원만 남는다", () => {
    const users = [
      { id: "u1", role: "agent", name: "김상담" },
      { id: "qa-system-agent", role: "agent", name: "QA 점검(상담원)" },
      { id: "u3", role: "agent", name: "시스템", systemAccount: true },
    ];
    const leads = [
      { id: "l1", assigneeId: "u1", createdAt: "2026-10-15T10:00:00+09:00" },
    ];

    const res = computeOpsDashboard({ leads, users, range: defaultRange });
    const agentIds = res.agents.map((a) => a.userId);

    expect(agentIds).toEqual(["u1"]);
    const u1 = res.agents.find((a) => a.userId === "u1")!;
    expect(u1.assigned).toBe(1);
  });
});
