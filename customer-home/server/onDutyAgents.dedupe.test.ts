import { describe, it, expect, vi, beforeEach } from "vitest";

const mockDocs: any[] = [];

vi.mock("./_core/firestore.js", () => {
  const queryObj = {
    where: vi.fn(() => queryObj),
    limit: vi.fn(() => queryObj),
    orderBy: vi.fn(() => queryObj),
    get: vi.fn(async () => ({
      docs: mockDocs,
    })),
  };
  return {
    firestore: {
      collection: vi.fn(() => queryObj),
    },
  };
});

describe("listOnDutyAgents Deduplication and KST Formatting", () => {
  beforeEach(() => {
    mockDocs.length = 0;
  });

  it("deduplicates agents by openId preferring doc.id === openId, and formats lastCheckInAt in Asia/Seoul", async () => {
    const { listOnDutyAgents } = await import("./db/attendance.js");

    mockDocs.push(
      {
        id: "doc_random_123",
        data: () => ({
          openId: "agent_qa_01",
          name: "QA 점검 계정 (중복)",
          workStatus: "meeting",
          role: "agent",
          lastCheckInAt: "2026-10-12T15:30:00.000Z",
        }),
      },
      {
        id: "agent_qa_01",
        data: () => ({
          openId: "agent_qa_01",
          name: "QA 점검 계정",
          workStatus: "on_duty",
          role: "agent",
          lastCheckInAt: "2026-10-12T15:30:00.000Z",
        }),
      },
      {
        id: "agent_other_02",
        data: () => ({
          openId: "agent_other_02",
          name: "다른 상담원",
          workStatus: "break",
          role: "agent",
          lastCheckInAt: "2026-10-12T16:00:00.000Z",
        }),
      }
    );

    const result = await listOnDutyAgents();

    expect(result).toHaveLength(2);

    const qaAgent = result.find((a) => a.openId === "agent_qa_01");
    expect(qaAgent).toBeDefined();
    expect(qaAgent?.workStatus).toBe("on_duty");
    expect(qaAgent?.name).toBe("QA 점검 계정");

    // "2026-10-12T15:30:00.000Z" is KST 2026-10-13 00:30 (오전 12:30 or 12:30)
    expect(qaAgent?.lastCheckInTime).toMatch(/12:30|00:30/);
    expect(qaAgent?.lastCheckInTime).toContain("12:30");
  }, 30_000);
});
