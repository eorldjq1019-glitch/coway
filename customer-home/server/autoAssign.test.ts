import { describe, expect, it, vi, beforeEach } from "vitest";

// Mock dependencies
const mockUpdate = vi.fn().mockResolvedValue(undefined);
const mockGet = vi.fn();
const mockAdd = vi.fn().mockResolvedValue({ id: "notif-123" });

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => ({
      doc: (id: string) => ({
        get: mockGet,
        update: mockUpdate,
      }),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: mockGet,
      add: mockAdd,
    }),
  },
}));

const mockListUsers = vi.fn();
const mockCreateAuditLog = vi.fn().mockResolvedValue("audit-123");

vi.mock("./db.js", () => ({
  listUsers: () => mockListUsers(),
  createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
}));

const mockCreateNotification = vi.fn().mockResolvedValue({ id: "notif-123" });
vi.mock("./db/notifications.js", () => ({
  createNotification: (...args: any[]) => mockCreateNotification(...args),
}));

import { autoAssignLead, getAutoAssignConfig } from "./db/autoAssign.js";

describe("M4: autoAssignLead Unit Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. 자동 배정 설정 기본값 로드", async () => {
    mockGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: true }),
    });

    const config = await getAutoAssignConfig();
    expect(config.enabled).toBe(true);
    expect(config.mode).toBe("roundRobin");
  });

  it("2. 출근한 상담원 중 당일 배정 건수가 적은 상담원에게 배정 (RoundRobin / Least-Assigned)", async () => {
    // Config: enabled
    mockGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: true }),
    });

    // Users
    mockListUsers.mockResolvedValue([
      { openId: "agent_A", name: "김상담", role: "agent", status: "active" },
      { openId: "agent_B", name: "이상담", role: "agent", status: "active" },
    ]);

    // Attendance checks: single batch query returning both on_duty
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [
        { data: () => ({ openId: "agent_A", status: "on_duty" }) },
        { data: () => ({ openId: "agent_B", status: "on_duty" }) },
      ],
    });

    // Today assignment counts: agent_A has 3, agent_B has 1
    mockGet.mockResolvedValueOnce({ size: 3 });
    mockGet.mockResolvedValueOnce({ size: 1 });

    const result = await autoAssignLead({
      consultationId: "consult-101",
      customerName: "홍길동",
    });

    expect(result.assigned).toBe(true);
    expect(result.assigneeId).toBe("agent_B");
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        assigneeId: "agent_B",
        leadStage: "consulting",
      })
    );
    expect(mockCreateAuditLog).toHaveBeenCalled();
  });

  it("3. 출근 중인 상담원이 없는 경우 미배정 처리 및 관리자 알림 발행", async () => {
    // Config: enabled
    mockGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: true }),
    });

    // Users
    mockListUsers.mockResolvedValue([
      { openId: "agent_A", name: "김상담", role: "agent", status: "active" },
    ]);

    // Attendance check: empty (미출근)
    mockGet.mockResolvedValueOnce({ empty: true, docs: [] });

    const result = await autoAssignLead({
      consultationId: "consult-102",
      customerName: "박고객",
    });

    expect(result.assigned).toBe(false);
    expect(result.reason).toBe("no_agent_available");
    expect(mockCreateNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "system",
        title: "상담 자동 배정 대기",
        targetRoles: ["manager", "president"],
      })
    );
  });
});
