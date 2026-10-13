import { describe, it, expect, vi, beforeEach } from "vitest";

const mockGetConfig = vi.fn();
const mockAutoAssignLead = vi.fn();
const mockHhmmKst = vi.fn();
const mockCaptureServerError = vi.fn();

const mockQueryGet = vi.fn();
const mockLimit = vi.fn(() => ({ get: mockQueryGet }));
const mockWhere = vi.fn(() => ({ limit: mockLimit }));
const mockDocUpdate = vi.fn(async () => {});
const mockDoc = vi.fn(() => ({ update: mockDocUpdate }));
const mockCollection = vi.fn(() => ({ where: mockWhere, doc: mockDoc }));

const mockDeleteSymbol = Symbol("FieldValue.delete");

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    delete: () => mockDeleteSymbol,
  },
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => mockCollection(col),
  },
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: (...args: any[]) => mockCaptureServerError(...args),
}));

vi.mock("../shared/kst.js", () => ({
  hhmmKst: () => mockHhmmKst(),
}));

vi.mock("./db/autoAssign.js", () => ({
  getAutoAssignConfig: () => mockGetConfig(),
  autoAssignLead: (...args: any[]) => mockAutoAssignLead(...args),
}));

import { assignPendingOffHours } from "./db/offHoursAssign.js";

describe("assignPendingOffHours", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("근무시간 밖 → 질의 0회, outside_work_hours 반환", async () => {
    mockHhmmKst.mockReturnValue("03:00");
    mockGetConfig.mockResolvedValue({
      enabled: true,
      mode: "roundRobin",
      onlyOnDuty: true,
      workStart: "09:00",
      workEnd: "18:00",
    });

    const res = await assignPendingOffHours();
    expect(res).toEqual({ checked: 0, assigned: 0, skipped: "outside_work_hours" });
    expect(mockCollection).not.toHaveBeenCalled();
    expect(mockWhere).not.toHaveBeenCalled();
    expect(mockQueryGet).not.toHaveBeenCalled();
  });

  it("근무시간 안 → 대기 2건 중 1건 배정 성공·1건 이미 담당 있음 → autoAssignLead 1회, pendingAutoAssign 삭제 2회", async () => {
    mockHhmmKst.mockReturnValue("10:00");
    mockGetConfig.mockResolvedValue({
      enabled: true,
      mode: "roundRobin",
      onlyOnDuty: true,
      workStart: "09:00",
      workEnd: "18:00",
    });

    const doc1Update = vi.fn(async () => {});
    const doc2Update = vi.fn(async () => {});

    mockQueryGet.mockResolvedValue({
      docs: [
        {
          id: "lead-1",
          data: () => ({ branchId: "b1" }),
          ref: { update: doc1Update },
        },
        {
          id: "lead-2",
          data: () => ({ branchId: "b2", assignedToUserId: "agent-already" }),
          ref: { update: doc2Update },
        },
      ],
    });

    mockAutoAssignLead.mockResolvedValue({ assigned: true, assigneeId: "agent-1" });

    const res = await assignPendingOffHours();
    expect(res).toEqual({ checked: 2, assigned: 1 });
    expect(mockAutoAssignLead).toHaveBeenCalledTimes(1);
    expect(mockAutoAssignLead).toHaveBeenCalledWith({
      consultationId: "lead-1",
      customerName: "",
      branchId: "b1",
    });

    expect(doc1Update).toHaveBeenCalledTimes(1);
    expect(doc1Update).toHaveBeenCalledWith({ pendingAutoAssign: mockDeleteSymbol });

    expect(doc2Update).toHaveBeenCalledTimes(1);
    expect(doc2Update).toHaveBeenCalledWith({ pendingAutoAssign: mockDeleteSymbol });
  });

  it("autoAssignLead 가 던져도(throw) 나머지 건 계속 진행", async () => {
    mockHhmmKst.mockReturnValue("10:00");
    mockGetConfig.mockResolvedValue({
      enabled: true,
      mode: "roundRobin",
      onlyOnDuty: true,
      workStart: "09:00",
      workEnd: "18:00",
    });

    const doc1Update = vi.fn(async () => {});
    const doc2Update = vi.fn(async () => {});

    mockQueryGet.mockResolvedValue({
      docs: [
        {
          id: "lead-throw",
          data: () => ({ branchId: "b1" }),
          ref: { update: doc1Update },
        },
        {
          id: "lead-ok",
          data: () => ({ branchId: "b2" }),
          ref: { update: doc2Update },
        },
      ],
    });

    mockAutoAssignLead
      .mockRejectedValueOnce(new Error("Lead DB lock timeout"))
      .mockResolvedValueOnce({ assigned: true, assigneeId: "agent-2" });

    const res = await assignPendingOffHours();
    expect(res).toEqual({ checked: 2, assigned: 1 });
    expect(mockAutoAssignLead).toHaveBeenCalledTimes(2);
    expect(doc1Update).not.toHaveBeenCalled();
    expect(doc2Update).toHaveBeenCalledTimes(1);
    expect(doc2Update).toHaveBeenCalledWith({ pendingAutoAssign: mockDeleteSymbol });
    expect(mockCaptureServerError).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ stage: "offHoursAssign.item", docId: "lead-throw" })
    );
  });
});
