import { describe, it, expect, beforeEach, vi } from "vitest";
import { TRPCError } from "@trpc/server";

// Mock DB functions
const mockApprove = vi.fn();
const mockReject = vi.fn();
const mockConfirmLegacy = vi.fn();
const mockAssertLeadAccess = vi.fn();

vi.mock("../db/partnerBankApproval.js", () => ({
  approvePendingBankAccount: (...args: any[]) => mockApprove(...args),
  rejectPendingBankAccount: (...args: any[]) => mockReject(...args),
  confirmLegacyBankAccount: (...args: any[]) => mockConfirmLegacy(...args),
}));

vi.mock("../leadAccessHelpers.js", () => ({
  assertLeadAccessById: (...args: any[]) => mockAssertLeadAccess(...args),
}));

import { partnerBankApprovalRouter } from "./partnerBankApprovalRouter.js";

describe("PL-SJF1 bankApproval router permissions & scoping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAssertLeadAccess.mockResolvedValue({ id: "p1", branchId: "gangnam" });
  });

  const callerFor = (role: string, branchScope: any = { kind: "all" }) => {
    return partnerBankApprovalRouter.createCaller({
      user: {
        openId: "user-1",
        name: "사용자",
        role,
        email: "test@coway.test",
      } as any,
      branchScope,
      req: {} as any,
      res: {} as any,
    });
  };

  it("approve·reject 는 대표·super_admin 만(팀장·지점장·상담원 FORBIDDEN, 이때 쓰기 0회)", async () => {
    const rolesForbidden = ["manager", "branch_manager", "counselor", "staff", "guest"];

    for (const role of rolesForbidden) {
      const caller = callerFor(role);
      await expect(
        caller.approve({ partnerId: "p1", expectedRequestId: "req-1" })
      ).rejects.toThrow();

      await expect(
        caller.reject({ partnerId: "p1", expectedRequestId: "req-1" })
      ).rejects.toThrow();

      await expect(
        caller.confirmLegacy({ partnerId: "p1" })
      ).rejects.toThrow();
    }

    expect(mockApprove).not.toHaveBeenCalled();
    expect(mockReject).not.toHaveBeenCalled();
    expect(mockConfirmLegacy).not.toHaveBeenCalled();

    // president and super_admin succeed
    const presCaller = callerFor("president");
    mockApprove.mockResolvedValueOnce({ success: true });
    const res = await presCaller.approve({ partnerId: "p1", expectedRequestId: "req-1" });
    expect(res.success).toBe(true);
    expect(mockApprove).toHaveBeenCalledTimes(1);

    const superCaller = callerFor("super_admin");
    mockReject.mockResolvedValueOnce({ success: true });
    const resRej = await superCaller.reject({ partnerId: "p1", expectedRequestId: "req-1" });
    expect(resRej.success).toBe(true);
    expect(mockReject).toHaveBeenCalledTimes(1);
  });

  it("지점 범위 검사는 bankAccountView(partnerAdmin.ts:148-152)와 같은 방식 (타 지점인 경우 FORBIDDEN)", async () => {
    mockAssertLeadAccess.mockResolvedValue({ id: "p1", branchId: "other-branch" });
    const caller = callerFor("president", { kind: "only", ids: ["gangnam"] });

    await expect(
      caller.approve({ partnerId: "p1", expectedRequestId: "req-1" })
    ).rejects.toThrow("해당 지점의 권한이 없습니다.");

    await expect(
      caller.reject({ partnerId: "p1", expectedRequestId: "req-1" })
    ).rejects.toThrow("해당 지점의 권한이 없습니다.");

    await expect(
      caller.confirmLegacy({ partnerId: "p1" })
    ).rejects.toThrow("해당 지점의 권한이 없습니다.");

    expect(mockApprove).not.toHaveBeenCalled();
    expect(mockReject).not.toHaveBeenCalled();
    expect(mockConfirmLegacy).not.toHaveBeenCalled();
  });
});
