import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const mockUpdate = vi.fn().mockResolvedValue(undefined);
const mockAddActivity = vi.fn().mockResolvedValue("act-123");
const mockCreateAuditLog = vi.fn().mockResolvedValue("audit-123");
const mockVoidReward = vi.fn().mockResolvedValue({ rewardStatus: "void" });
const mockCancelConfirmedReward = vi.fn().mockResolvedValue({ result: "removed", rewardStatus: "void" });

let mockLeadData: any = {
  id: "lead-1",
  leadStage: "won",
  branchId: "gangnam",
  contractedAt: new Date("2026-10-01"),
  name: "테스트고객",
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => ({
      doc: (id: string) => ({
        id,
        update: mockUpdate,
        collection: () => ({ add: mockAddActivity }),
      }),
    }),
  },
}));

vi.mock("./db/collections.js", () => ({
  CONSULTATIONS: "consultationRequests",
  consultationDoc: (id: string) => ({
    id,
    update: mockUpdate,
    collection: () => ({ add: mockAddActivity }),
  }),
}));

vi.mock("./leadAccessHelpers.js", () => ({
  assertLeadAccess: vi.fn(),
  assertLeadAccessById: vi.fn(async () => mockLeadData),
  resolveBranchScope: vi.fn(() => ({ kind: "all" })),
  toLeadListItem: vi.fn((d: any) => d),
  leadSourceChannel: vi.fn(() => "web"),
}));

vi.mock("./db/firstContact.js", () => ({
  markFirstContact: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db.js", () => ({
  createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
}));

vi.mock("./db/crmActivities.js", () => ({
  addCrmActivity: (...args: any[]) => mockAddActivity(...args),
}));

vi.mock("./db/rewardLedger.js", () => ({
  voidReward: (...args: any[]) => mockVoidReward(...args),
}));

vi.mock("./db/rewardPayout.js", () => ({
  cancelConfirmedReward: (...args: any[]) => mockCancelConfirmedReward(...args),
}));

import { leadInboxRouter } from "./routers/leadInbox.js";

describe("leadInbox.updateStage won -> lost contract cancellation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLeadData = {
      id: "lead-1",
      leadStage: "won",
      branchId: "gangnam",
      contractedAt: new Date("2026-10-01"),
      name: "테스트고객",
    };
  });

  const caller = leadInboxRouter.createCaller({
    user: { id: "u-1", openId: "agent-1", role: "agent", branchId: "gangnam", name: "김상담" },
    req: {} as any,
    res: {} as any,
  } as any);

  it("사유 없음 또는 2자 미만 시 BAD_REQUEST 발생 및 DB 쓰기 0회", async () => {
    await expect(caller.updateStage({ id: "lead-1", stage: "lost" })).rejects.toThrow(TRPCError);
    await expect(caller.updateStage({ id: "lead-1", stage: "lost", note: " " })).rejects.toThrow(TRPCError);
    await expect(caller.updateStage({ id: "lead-1", stage: "lost", note: "가" })).rejects.toThrow(TRPCError);

    // 쓰기 0회 검증: update 가 단 한 번도 불리지 않아야 함
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockAddActivity).not.toHaveBeenCalled();
  });

  it("사유 있음(2자 이상) 시 성공, leadStage lost 변경 및 활동/감사 로그 기록", async () => {
    const res = await caller.updateStage({ id: "lead-1", stage: "lost", note: "고객 단순변심 취소" });
    expect(res).toEqual({ success: true });

    // update 1회 호출
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const updateArgs = mockUpdate.mock.calls[0][0];
    expect(updateArgs.leadStage).toBe("lost");

    // contractedAt 은 지우지 않음
    expect(updateArgs.contractedAt).toBeUndefined();

    // CRM 활동 기록 확인
    expect(mockAddActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        consultationId: "lead-1",
        type: "status_change",
        note: "계약 취소: 고객 단순변심 취소",
      })
    );

    // 감사 로그 기록 확인
    expect(mockCreateAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "lead.stage_change",
        entityId: "lead-1",
        afterJson: expect.objectContaining({
          stage: "lost",
          cancelReason: "고객 단순변심 취소",
        }),
      })
    );
  });

  it("보상 승인 상태(approved)일 때 voidReward 호출 연동", async () => {
    mockLeadData.rewardStatus = "approved";
    await caller.updateStage({ id: "lead-1", stage: "lost", note: "고객 취소 요청" });
    expect(mockVoidReward).toHaveBeenCalledWith(
      expect.objectContaining({
        consultationId: "lead-1",
        reason: "고객 취소 요청",
        allowed: ["requested", "approved"],
      })
    );
  });

  it("보상 확정 상태(confirmed)일 때 cancelConfirmedReward 호출 연동", async () => {
    mockLeadData.rewardStatus = "confirmed";
    await caller.updateStage({ id: "lead-1", stage: "lost", note: "설치 전 고객 취소" });
    expect(mockCancelConfirmedReward).toHaveBeenCalledWith(
      expect.objectContaining({
        consultationId: "lead-1",
        reason: "설치 전 고객 취소",
      })
    );
  });
});
