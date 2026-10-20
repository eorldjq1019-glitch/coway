import { describe, it, expect, vi, beforeEach } from "vitest";

const mockSet = vi.fn();
const mockAddActivity = vi.fn();
const mockCreateAuditLog = vi.fn();

const orgUnitMap: Record<string, any> = {
  gangnam: { name: "강남지점", unitType: "branch", active: 1 },
  busan: { name: "부산지점", unitType: "branch", active: 1 },
  inactive_branch: { name: "휴업지점", unitType: "branch", active: 0 },
  hq_unit: { name: "본사조직", unitType: "headquarters", active: 1 },
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => {
      if (col === "organizationUnits") {
        return {
          doc: (id: string) => ({
            get: async () => ({
              id,
              exists: Boolean(orgUnitMap[id]),
              data: () => orgUnitMap[id],
            }),
          }),
        };
      }
      return { doc: () => ({ get: async () => ({ exists: false }) }) };
    }),
  },
}));

vi.mock("./db/collections.js", () => ({
  consultationDoc: vi.fn(() => ({
    set: mockSet,
  })),
  activitiesOf: vi.fn(() => ({
    add: mockAddActivity,
  })),
}));

vi.mock("./db.js", () => ({
  createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
  validateReferralCode: vi.fn().mockResolvedValue({ valid: true }),
}));

vi.mock("./db/business.org.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/business.org.js")>();
  return {
    ...actual,
    listOrganizationUnits: vi.fn().mockResolvedValue([
      { id: "gangnam", name: "강남지점", unitType: "branch", active: 1 },
      { id: "busan", name: "부산지점", unitType: "branch", active: 1 },
      { id: "inactive_branch", name: "휴업지점", unitType: "branch", active: 0 },
      { id: "hq_unit", name: "본사조직", unitType: "headquarters", active: 1 },
    ]),
  };
});

const mockUsers: Record<string, any> = {
  "agent-gangnam": { openId: "agent-gangnam", name: "강남요원", branchId: "gangnam" },
  "agent-busan": { openId: "agent-busan", name: "부산요원", branchId: "busan" },
};

vi.mock("./db/admin.users.js", () => ({
  getUserByOpenId: vi.fn(async (openId: string) => mockUsers[openId]),
}));

import { router } from "./_core/trpc.js";
import { createManualConsultation } from "./procedures/manualConsultation.js";

const testRouter = router({ createManualConsultation });

describe("manualConsultation.branch (FX-D1)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("(a) president + branchId 'gangnam'(존재) → 저장 branchId 'gangnam'", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "pres-1", role: "president" },
      req: { ip: "127.0.0.1" },
    } as any);

    const res = await caller.createManualConsultation({
      name: "고객A",
      phone: "010-1111-2222",
      branchId: "gangnam",
    });

    expect(res.success).toBe(true);
    expect(mockSet).toHaveBeenCalledTimes(1);
    const saved = mockSet.mock.calls[0][0];
    expect(saved.branchId).toBe("gangnam");
    expect(mockCreateAuditLog).toHaveBeenCalledTimes(1);
    expect(mockCreateAuditLog.mock.calls[0][0].afterJson.branchId).toBe("gangnam");
  });

  it("(b) president + null → 저장 branchId null, FORBIDDEN 아님", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "pres-1", role: "president" },
      req: { ip: "127.0.0.1" },
    } as any);

    const res = await caller.createManualConsultation({
      name: "고객B",
      phone: "010-3333-4444",
      branchId: null,
    });

    expect(res.success).toBe(true);
    expect(mockSet).toHaveBeenCalledTimes(1);
    const saved = mockSet.mock.calls[0][0];
    expect(saved.branchId).toBeNull();
  });

  it("(c) president + 없는 id → BAD_REQUEST, 저장 0회", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "pres-1", role: "president" },
      req: { ip: "127.0.0.1" },
    } as any);

    await expect(
      caller.createManualConsultation({
        name: "고객C",
        phone: "010-5555-6666",
        branchId: "nonexistent_branch",
      })
    ).rejects.toThrow("존재하지 않는 지점입니다.");

    expect(mockSet).toHaveBeenCalledTimes(0);
  });

  it("(d) agent(branchId 'busan') + 입력 'gangnam' → 저장 'busan'(입력 무시)", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "agent-1", role: "agent", branchId: "busan" },
      req: { ip: "127.0.0.1" },
    } as any);

    const res = await caller.createManualConsultation({
      name: "고객D",
      phone: "010-7777-8888",
      branchId: "gangnam",
    });

    expect(res.success).toBe(true);
    expect(mockSet).toHaveBeenCalledTimes(1);
    const saved = mockSet.mock.calls[0][0];
    expect(saved.branchId).toBe("busan");
  });

  it("(e) agent 지점 없음 → FORBIDDEN, 저장 0회", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "agent-2", role: "agent", branchId: null },
      req: { ip: "127.0.0.1" },
    } as any);

    await expect(
      caller.createManualConsultation({
        name: "고객E",
        phone: "010-9999-0000",
      })
    ).rejects.toThrow("소속 지점이 지정되지 않은 계정입니다.");

    expect(mockSet).toHaveBeenCalledTimes(0);
  });

  it("(f) 타 지점 담당자 → BAD_REQUEST·저장 0회", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "pres-1", role: "president" },
      req: { ip: "127.0.0.1" },
    } as any);

    await expect(
      caller.createManualConsultation({
        name: "고객F",
        phone: "010-1212-3434",
        branchId: "gangnam",
        assigneeId: "agent-busan",
      })
    ).rejects.toThrow("선택한 지점 소속 상담원이 아닙니다.");

    expect(mockSet).toHaveBeenCalledTimes(0);
  });
});
