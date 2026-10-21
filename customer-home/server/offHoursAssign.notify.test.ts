import { describe, it, expect, vi, beforeEach } from "vitest";

const mockCreateNotification = vi.fn().mockResolvedValue({ id: "notif-1" });
const mockListUsers = vi.fn();
const mockCaptureServerError = vi.fn();

const mockConfigDoc = {
  exists: true,
  data: () => ({
    enabled: true,
    mode: "roundRobin",
    onlyOnDuty: true,
    workStart: "09:00",
    workEnd: "18:00",
  }),
};

let mockPendingConsultations: Array<{ id: string; data: () => Record<string, any> }> = [];
let mockAttendanceDocs: Array<{ id: string; data: () => Record<string, any> }> = [];

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    delete: () => Symbol("FieldValue.delete"),
  },
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => {
      if (name === "systemConfigurations" || name === "systemConfigs") {
        return {
          doc: (_id: string) => ({
            get: vi.fn().mockResolvedValue(mockConfigDoc),
          }),
        };
      }
      if (name === "consultationRequests") {
        return {
          where: (_field: string, _op: string, _val: any) => ({
            limit: (_n: number) => ({
              get: vi.fn().mockResolvedValue({
                docs: mockPendingConsultations,
              }),
            }),
          }),
          doc: (_id: string) => ({
            set: vi.fn().mockResolvedValue(undefined),
            update: vi.fn().mockResolvedValue(undefined),
          }),
        };
      }
      if (name === "agentAttendances") {
        return {
          where: (_field: string, _op: string, _val: any) => ({
            get: vi.fn().mockResolvedValue({
              docs: mockAttendanceDocs,
            }),
          }),
        };
      }
      return {
        doc: (_id: string) => ({ get: vi.fn(), set: vi.fn(), update: vi.fn() }),
        where: () => ({ get: vi.fn(), limit: () => ({ get: vi.fn() }) }),
      };
    },
    runTransaction: vi.fn(),
  },
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: (...args: any[]) => mockCaptureServerError(...args),
}));

vi.mock("../shared/kst.js", () => ({
  hhmmKst: vi.fn(() => "10:00"),
  ymdKst: vi.fn(() => "2026-10-14"),
  startOfDayKst: vi.fn(() => new Date("2026-10-14T00:00:00+09:00")),
}));

vi.mock("./db.js", () => ({
  listUsers: () => mockListUsers(),
  createAuditLog: vi.fn().mockResolvedValue("audit-1"),
}));

vi.mock("./db/notifications.js", () => ({
  createNotification: (...args: any[]) => mockCreateNotification(...args),
}));

import { assignPendingOffHours } from "./db/offHoursAssign.js";
import { autoAssignLead } from "./db/autoAssign.js";

describe("FX-U1B: offHoursAssign notification suppression", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("배정 가능 상담원 0명(전원 휴가) + 대기 2건 → assignPendingOffHours 실행 시 createNotification 0회", async () => {
    mockListUsers.mockResolvedValue([
      { openId: "agent-1", role: "agent", status: "active", branchId: "b1", assignPausedUntil: "2026-10-14" },
    ]);
    mockAttendanceDocs = [];
    mockPendingConsultations = [
      { id: "lead-1", data: () => ({ branchId: "b1" }) },
      { id: "lead-2", data: () => ({ branchId: "b2" }) },
    ];

    const res = await assignPendingOffHours();
    expect(res).toEqual({ checked: 2, assigned: 0 });
    expect(mockCreateNotification).toHaveBeenCalledTimes(0);
  });

  it("autoAssignLead 를 기본값으로 직접 부르면(상담 생성 경로) createNotification 1회", async () => {
    mockListUsers.mockResolvedValue([
      { openId: "agent-1", role: "agent", status: "active", branchId: "b1", assignPausedUntil: "2026-10-14" },
    ]);
    mockAttendanceDocs = [];

    const res = await autoAssignLead({
      consultationId: "lead-direct",
      customerName: "홍길동",
    });

    expect(res).toEqual({
      assigned: false,
      assigneeId: null,
      reason: "no_agent_available",
    });
    expect(mockCreateNotification).toHaveBeenCalledTimes(1);
    expect(mockCreateNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "system",
        title: "상담 자동 배정 대기",
        targetRoles: ["manager", "branch_manager", "president"],
      })
    );
  });
});
