import { describe, expect, it, vi, beforeEach } from "vitest";
import { isTestAccountEmail } from "../shared/testAccount.js";

const mockUpdate = vi.fn().mockResolvedValue(undefined);
const mockGet = vi.fn();
const mockAdd = vi.fn().mockResolvedValue({ id: "notif-123" });

let mockLeadData: Record<string, unknown> = { status: "new", leadStage: "new", branchId: "branch-A" };
let mockAgentData: Record<string, unknown> = { role: "agent", status: "active", branchId: "branch-A" };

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
    runTransaction: vi.fn(async (fn: (tx: any) => Promise<unknown>) => {
      const tx = {
        get: vi.fn(async (refOrQuery: { _colName?: string }) => {
          if (refOrQuery?._colName === "users") return { exists: true, docs: [{ exists: true, data: () => mockAgentData }] };
          return { exists: true, data: () => mockLeadData };
        }),
        update: vi.fn((_ref: unknown, data: unknown) => mockUpdate(data)),
      };
      return await fn(tx);
    }),
  },
}));

const mockListUsers = vi.fn();
vi.mock("./db.js", () => ({
  listUsers: () => mockListUsers(),
  createAuditLog: vi.fn().mockResolvedValue("audit-123"),
}));

vi.mock("./db/notifications.js", () => ({
  createNotification: vi.fn().mockResolvedValue({ id: "notif-123" }),
}));

import { autoAssignLead } from "./db/autoAssign.js";

describe("PH24: isTestAccountEmail & autoAssignLead exclusion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLeadData = { status: "new", leadStage: "new", branchId: "branch-A" };
    mockAgentData = { role: "agent", status: "active", branchId: "branch-A" };
  });

  describe("① isTestAccountEmail 단위 테스트", () => {
    it("도메인이 .local 인 경우 true 반환", () => {
      expect(isTestAccountEmail("qa@coway.local")).toBe(true);
      expect(isTestAccountEmail("QA@Coway-2026.LOCAL ")).toBe(true);
      expect(isTestAccountEmail("x@a.b.local")).toBe(true);
    });

    it("일반 도메인 및 비문자열/비정상 형식은 false 반환", () => {
      expect(isTestAccountEmail("a@gmail.com")).toBe(false);
      expect(isTestAccountEmail("local@gmail.com")).toBe(false);
      expect(isTestAccountEmail("a@locale.com")).toBe(false);
      expect(isTestAccountEmail("a@local")).toBe(false);
      expect(isTestAccountEmail("")).toBe(false);
      expect(isTestAccountEmail(undefined)).toBe(false);
      expect(isTestAccountEmail(123)).toBe(false);
      expect(isTestAccountEmail(null)).toBe(false);
    });
  });

  describe("② autoAssignLead 테스트 계정 제외 연계 확인", () => {
    it("qa@coway.local 과 real@gmail.com 이 함께 있으면 real@gmail.com 에 배정", async () => {
      mockGet.mockResolvedValueOnce({ exists: true, data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: false }) });
      mockListUsers.mockResolvedValue([
        { openId: "agent_qa", role: "agent", status: "active", email: "qa@coway.local", branchId: "branch-A" },
        { openId: "agent_real", role: "agent", status: "active", email: "real@gmail.com", branchId: "branch-A" },
      ]);
      mockGet.mockResolvedValueOnce({ size: 0 });
      mockAgentData = { role: "agent", status: "active", branchId: "branch-A" };

      const res = await autoAssignLead({ consultationId: "lead-1", customerName: "테스트고객", branchId: "branch-A" });
      expect(res.assigned).toBe(true);
      expect(res.assigneeId).toBe("agent_real");
    });

    it("qa@coway.local 만 있으면 no_agent_available 반환", async () => {
      mockGet.mockResolvedValueOnce({ exists: true, data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: false }) });
      mockListUsers.mockResolvedValue([
        { openId: "agent_qa", role: "agent", status: "active", email: "qa@coway.local", branchId: "branch-A" },
      ]);

      const res = await autoAssignLead({ consultationId: "lead-2", customerName: "테스트고객", branchId: "branch-A" });
      expect(res.assigned).toBe(false);
      expect(res.assigneeId).toBeNull();
      expect(res.reason).toBe("no_agent_available");
    });
  });
});
