import { describe, expect, it, vi, beforeEach } from "vitest";
import { applyPartnerSourceQuery } from "./db/leadSourceQuery.js";

const callLog: { method: string; args: any[] }[] = [];

const createMockQuery = () => {
  const q: any = {
    where: vi.fn((...args: any[]) => {
      callLog.push({ method: "where", args });
      return q;
    }),
    orderBy: vi.fn((...args: any[]) => {
      callLog.push({ method: "orderBy", args });
      return q;
    }),
    limit: vi.fn((...args: any[]) => {
      callLog.push({ method: "limit", args });
      return q;
    }),
    get: vi.fn(async () => {
      callLog.push({ method: "get", args: [] });
      return { docs: [] };
    }),
    count: vi.fn(() => ({
      get: vi.fn(async () => ({
        data: () => ({ count: 0 }),
      })),
    })),
  };
  return q;
};

let queryInstance: any = null;

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => {
      if (!queryInstance) queryInstance = createMockQuery();
      return queryInstance;
    }),
    runTransaction: vi.fn(),
    batch: vi.fn(),
  },
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue(undefined),
}));

import { leadInboxRouter } from "./routers/leadInbox.js";

describe("FX-T1: leadSourceQuery and leadInbox partner query integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    callLog.length = 0;
    queryInstance = null;
  });

  describe("applyPartnerSourceQuery unit tests", () => {
    it("source 'partner', status 없음 -> where('source', 'in', ['partner', 'partner_application']) 1회", () => {
      const mockWhere = vi.fn().mockReturnThis();
      const fakeQuery = { where: mockWhere } as any;

      const result = applyPartnerSourceQuery(fakeQuery, { source: "partner" });

      expect(mockWhere).toHaveBeenCalledTimes(1);
      expect(mockWhere).toHaveBeenCalledWith("source", "in", ["partner", "partner_application"]);
      expect(result).toBe(fakeQuery);
    });

    it("source 'partner', status 'in_progress' -> where 0회", () => {
      const mockWhere = vi.fn().mockReturnThis();
      const fakeQuery = { where: mockWhere } as any;

      const result = applyPartnerSourceQuery(fakeQuery, { source: "partner", status: "in_progress" });

      expect(mockWhere).toHaveBeenCalledTimes(0);
      expect(result).toBe(fakeQuery);
    });

    it("source 없음 -> where 0회", () => {
      const mockWhere = vi.fn().mockReturnThis();
      const fakeQuery = { where: mockWhere } as any;

      const result = applyPartnerSourceQuery(fakeQuery, {});

      expect(mockWhere).toHaveBeenCalledTimes(0);
      expect(result).toBe(fakeQuery);
    });
  });

  describe("leadInbox.list integration with partner query", () => {
    it("leadInbox.list({ source: 'partner' }) 지점 직원 호출 시 where branchId==, where source in, orderBy updatedAt desc 순으로 질의가 만들어진다", async () => {
      const caller = leadInboxRouter.createCaller({
        user: { openId: "agent_1", role: "agent", branchId: "branch_gangnam" },
      } as any);

      await caller.list({ source: "partner" });

      expect(callLog.length).toBeGreaterThanOrEqual(3);
      expect(callLog[0]).toEqual({
        method: "where",
        args: ["branchId", "==", "branch_gangnam"],
      });
      expect(callLog[1]).toEqual({
        method: "where",
        args: ["source", "in", ["partner", "partner_application"]],
      });
      expect(callLog[2]).toEqual({
        method: "orderBy",
        args: ["updatedAt", "desc"],
      });
    });
  });
});
