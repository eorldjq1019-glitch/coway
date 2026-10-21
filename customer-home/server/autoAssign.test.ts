import { describe, expect, it, vi, beforeEach } from "vitest";

const mockUpdate = vi.fn().mockResolvedValue(undefined);
const mockGet = vi.fn();
const mockAdd = vi.fn().mockResolvedValue({ id: "notif-123" });

let mockLeadData: any = { status: "new", leadStage: "new", branchId: "branch-A" };
let mockAgentData: any = { role: "agent", status: "active", branchId: "branch-A" };

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => {
      const q: any = { _isQuery: true, _colName: name, where: vi.fn(() => q), limit: vi.fn(() => q), get: mockGet, orderBy: vi.fn(() => q) };
      return {
        _colName: name,
        doc: (id: string) => ({ _isDoc: true, _colName: name, id, get: mockGet, update: mockUpdate }),
        where: vi.fn(() => q), limit: vi.fn(() => q), orderBy: vi.fn(() => q), get: mockGet, add: mockAdd,
      };
    },
    runTransaction: vi.fn(async (fn: any) => {
      const tx = {
        get: vi.fn(async (refOrQuery: any) => {
          if (refOrQuery?._colName === "users") return { exists: true, docs: [{ exists: true, data: () => mockAgentData }] };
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
    mockLeadData = { status: "new", leadStage: "new", branchId: "branch-A" };
    mockAgentData = { role: "agent", status: "active", branchId: "branch-A" };
  });

  it("1. 자동 배정 설정 기본값 로드", async () => {
    mockGet.mockResolvedValueOnce({ exists: true, data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: true }) });
    const config = await getAutoAssignConfig();
    expect(config.enabled).toBe(true);
    expect(config.mode).toBe("roundRobin");
  });

  it("2. 출근한 상담원 중 당일 배정 건수가 적은 상담원에게 배정 (RoundRobin / Least-Assigned)", async () => {
    mockGet.mockResolvedValueOnce({ exists: true, data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: true }) });
    mockListUsers.mockResolvedValue([
      { openId: "agent_A", name: "김상담", role: "agent", status: "active" },
      { openId: "agent_B", name: "이상담", role: "agent", status: "active" },
    ]);
    mockGet.mockResolvedValueOnce({
      empty: false, docs: [{ data: () => ({ openId: "agent_A", status: "on_duty" }) }, { data: () => ({ openId: "agent_B", status: "on_duty" }) }],
    });
    mockGet.mockResolvedValueOnce({ size: 3 });
    mockGet.mockResolvedValueOnce({ size: 1 });

    const result = await autoAssignLead({ consultationId: "consult-101", customerName: "홍길동" });
    expect(result.assigned).toBe(true);
    expect(result.assigneeId).toBe("agent_B");
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ assigneeId: "agent_B", leadStage: "consulting" }));
    expect(mockCreateAuditLog).toHaveBeenCalled();
  });

  it("3. 출근 기록 없음 + 활성 상담원 1명 → 그 상담원에게 배정(basis all_active)", async () => {
    mockGet.mockResolvedValueOnce({ exists: true, data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: true }) });
    mockListUsers.mockResolvedValue([{ openId: "agent_A", name: "김상담", role: "agent", status: "active", branchId: "branch-A" }]);
    mockGet.mockResolvedValueOnce({ empty: true, docs: [] });
    mockGet.mockResolvedValueOnce({ size: 0 });
    mockLeadData = { status: "new", leadStage: "new", branchId: "branch-A" };
    mockAgentData = { role: "agent", status: "active", branchId: "branch-A" };

    const result = await autoAssignLead({ consultationId: "consult-102", customerName: "박고객", branchId: "branch-A" });
    expect(result.assigned).toBe(true);
    expect(result.assigneeId).toBe("agent_A");
    expect(mockCreateAuditLog).toHaveBeenCalledWith(expect.objectContaining({
      afterJson: expect.objectContaining({ assigneeId: "agent_A", basis: "all_active" }),
    }));
  });

  it("3-1. 후보 0명(전원 휴가 또는 상담원 없음)인 경우 미배정 처리 및 관리자 알림 발행", async () => {
    mockGet.mockResolvedValueOnce({ exists: true, data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: true }) });
    mockListUsers.mockResolvedValue([]);

    const result = await autoAssignLead({ consultationId: "consult-102-none", customerName: "박고객" });
    expect(result.assigned).toBe(false);
    expect(result.reason).toBe("no_agent_available");
    expect(mockCreateNotification).toHaveBeenCalledWith(expect.objectContaining({
      type: "system",
      title: "상담 자동 배정 대기",
      message: "배정할 수 있는 상담원이 없습니다(전원 휴가이거나 상담원 계정 없음)",
      targetRoles: ["manager", "branch_manager", "president"],
    }));
  });

  it("4. agent status === 'revoked' 인 경우 배정 실패 (assigned: false)", async () => {
    mockGet.mockResolvedValueOnce({ exists: true, data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: true }) });
    mockListUsers.mockResolvedValue([{ openId: "agent_A", name: "김상담", role: "agent", status: "active" }]);
    mockGet.mockResolvedValueOnce({ empty: false, docs: [{ data: () => ({ openId: "agent_A", status: "on_duty" }) }] });
    mockGet.mockResolvedValueOnce({ size: 0 });
    mockAgentData = { role: "agent", status: "revoked", branchId: "branch-A" };

    const result = await autoAssignLead({ consultationId: "c-revoked", customerName: "테스트" });
    expect(result.assigned).toBe(false);
    expect(result.reason).toBe("agent_inactive_or_transferred");
  });

  it("5. agent status === 'resigned' 인 경우 배정 실패 (assigned: false)", async () => {
    mockGet.mockResolvedValueOnce({ exists: true, data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: true }) });
    mockListUsers.mockResolvedValue([{ openId: "agent_A", name: "김상담", role: "agent", status: "active" }]);
    mockGet.mockResolvedValueOnce({ empty: false, docs: [{ data: () => ({ openId: "agent_A", status: "on_duty" }) }] });
    mockGet.mockResolvedValueOnce({ size: 0 });
    mockAgentData = { role: "agent", status: "resigned", branchId: "branch-A" };

    const result = await autoAssignLead({ consultationId: "c-resigned", customerName: "테스트" });
    expect(result.assigned).toBe(false);
    expect(result.reason).toBe("agent_inactive_or_transferred");
  });

  it("6. 상담 문서 지점과 상담원 지점 불일치 시 branch_mismatch 반환 + 관리자 알림 1회", async () => {
    mockGet.mockResolvedValueOnce({ exists: true, data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: true }) });
    mockListUsers.mockResolvedValue([{ openId: "agent_A", name: "김상담", role: "agent", status: "active" }]);
    mockGet.mockResolvedValueOnce({ empty: false, docs: [{ data: () => ({ openId: "agent_A", status: "on_duty" }) }] });
    mockGet.mockResolvedValueOnce({ size: 0 });
    mockLeadData = { status: "new", leadStage: "new", branchId: "branch-A" };
    mockAgentData = { role: "agent", status: "active", branchId: "branch-B" };

    const result = await autoAssignLead({ consultationId: "c-diff-branch", customerName: "테스트" });
    expect(result.assigned).toBe(false);
    expect(result.reason).toBe("branch_mismatch");
    expect(mockCreateNotification).toHaveBeenCalledTimes(1);
  });

  it("7. 상담 문서에 지점 있으나 상담원 지점 없음 시 branch_mismatch 반환 + 관리자 알림 1회", async () => {
    mockGet.mockResolvedValueOnce({ exists: true, data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: true }) });
    mockListUsers.mockResolvedValue([{ openId: "agent_A", name: "김상담", role: "agent", status: "active" }]);
    mockGet.mockResolvedValueOnce({ empty: false, docs: [{ data: () => ({ openId: "agent_A", status: "on_duty" }) }] });
    mockGet.mockResolvedValueOnce({ size: 0 });
    mockLeadData = { status: "new", leadStage: "new", branchId: "branch-A" };
    mockAgentData = { role: "agent", status: "active", branchId: null };

    const result = await autoAssignLead({ consultationId: "c-no-branch", customerName: "테스트" });
    expect(result.assigned).toBe(false);
    expect(result.reason).toBe("branch_mismatch");
    expect(mockCreateNotification).toHaveBeenCalledTimes(1);
  });
});
