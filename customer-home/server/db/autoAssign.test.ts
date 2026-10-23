import { describe, expect, it, vi, beforeEach } from "vitest";
import { ymdKst } from "../../shared/kst.js";

const mockUpdate = vi.fn().mockResolvedValue(undefined);
const mockGet = vi.fn();

let mockLeadData: any = { status: "new", leadStage: "new", branchId: "branch-A" };
let mockAgentData: any = { role: "agent", status: "active", branchId: "branch-A" };

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => {
      const q: any = { _isQuery: true, _colName: name, where: vi.fn(() => q), limit: vi.fn(() => q), get: mockGet, orderBy: vi.fn(() => q) };
      return {
        _colName: name,
        doc: (id: string) => ({ _isDoc: true, _colName: name, id, get: mockGet, update: mockUpdate }),
        where: vi.fn(() => q), limit: vi.fn(() => q), orderBy: vi.fn(() => q), get: mockGet,
      };
    },
    runTransaction: vi.fn(async (fn: any) => {
      const tx = {
        get: vi.fn(async (refOrQuery: any) => {
          if (refOrQuery?._colName === "users") {
            return { exists: true, docs: [{ exists: true, data: () => mockAgentData }] };
          }
          return { exists: true, data: () => mockLeadData };
        }),
        update: vi.fn((ref: any, data: any) => mockUpdate(data)),
      };
      return await fn(tx);
    }),
  },
}));

const mockListUsers = vi.fn();
const mockCreateAuditLog = vi.fn().mockResolvedValue("audit-123");

vi.mock("../db.js", () => ({
  listUsers: () => mockListUsers(),
  createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
}));

vi.mock("./notifications.js", () => ({
  createNotification: vi.fn().mockResolvedValue({ id: "notif-123" }),
}));

import { autoAssignLead } from "./autoAssign.js";

describe("autoAssignLead 트랜잭션 내 재검증 경로 (:171-177)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLeadData = { status: "new", leadStage: "new", branchId: "branch-A" };
  });

  it("미래 휴가(from 내일) 직원은 오늘 배정됨", async () => {
    const today = ymdKst();
    const tomorrow = ymdKst(new Date(Date.now() + 86400000));
    const nextWeek = ymdKst(new Date(Date.now() + 7 * 86400000));

    mockListUsers.mockResolvedValue([
      { openId: "agent-future", name: "미래휴가자", role: "agent", status: "active", branchId: "branch-A" },
    ]);
    mockAgentData = {
      role: "agent", status: "active", branchId: "branch-A",
      assignPauseFrom: tomorrow, assignPausedUntil: nextWeek,
    };
    mockGet.mockResolvedValueOnce({ empty: true, docs: [] }); // attendances
    mockGet.mockResolvedValueOnce({ size: 0 }); // assigned count

    const res = await autoAssignLead({ consultationId: "c-future", customerName: "김고객", branchId: "branch-A" });
    expect(res.assigned).toBe(true);
    expect(res.assigneeId).toBe("agent-future");
  });

  it("기간 중이면 제외됨 (트랜잭션 재검증 실패)", async () => {
    const today = ymdKst();
    const yesterday = ymdKst(new Date(Date.now() - 86400000));
    const tomorrow = ymdKst(new Date(Date.now() + 86400000));

    mockListUsers.mockResolvedValue([
      { openId: "agent-during", name: "휴가중", role: "agent", status: "active", branchId: "branch-A" },
    ]);
    mockAgentData = {
      role: "agent", status: "active", branchId: "branch-A",
      assignPauseFrom: yesterday, assignPausedUntil: tomorrow,
    };
    mockGet.mockResolvedValueOnce({ empty: true, docs: [] });
    mockGet.mockResolvedValueOnce({ size: 0 });

    const res = await autoAssignLead({ consultationId: "c-during", customerName: "이고객", branchId: "branch-A" });
    expect(res.assigned).toBe(false);
    expect(res.reason).toBe("agent_inactive_or_transferred");
  });

  it("기존 데이터(from 없음, until 오늘) 제외됨 (트랜잭션 재검증 실패)", async () => {
    const today = ymdKst();

    mockListUsers.mockResolvedValue([
      { openId: "agent-legacy", name: "기존휴가자", role: "agent", status: "active", branchId: "branch-A" },
    ]);
    mockAgentData = {
      role: "agent", status: "active", branchId: "branch-A",
      assignPausedUntil: today,
    };
    mockGet.mockResolvedValueOnce({ empty: true, docs: [] });
    mockGet.mockResolvedValueOnce({ size: 0 });

    const res = await autoAssignLead({ consultationId: "c-legacy", customerName: "박고객", branchId: "branch-A" });
    expect(res.assigned).toBe(false);
    expect(res.reason).toBe("agent_inactive_or_transferred");
  });
});
