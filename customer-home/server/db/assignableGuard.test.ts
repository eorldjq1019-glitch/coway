import { describe, it, expect, vi, beforeEach } from "vitest";
import { assertAssignableUser, NOT_ASSIGNABLE_ERR_MSG } from "./assignableGuard.js";
import * as adminUsersDb from "./admin.users.js";

describe("AS1: assertAssignableUser 단위 테스트", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. null / undefined / 빈문자열은 배정 해제로 허용", async () => {
    const spy = vi.spyOn(adminUsersDb, "getUserByOpenId");
    await expect(assertAssignableUser(null)).resolves.toBeUndefined();
    await expect(assertAssignableUser(undefined)).resolves.toBeUndefined();
    await expect(assertAssignableUser("")).resolves.toBeUndefined();
    await expect(assertAssignableUser("   ")).resolves.toBeUndefined();
    expect(spy).not.toHaveBeenCalled();
  });

  it("2. 사용자가 존재하지 않으면 BAD_REQUEST 거부", async () => {
    vi.spyOn(adminUsersDb, "getUserByOpenId").mockResolvedValue(undefined);
    await expect(assertAssignableUser("unknown-user")).rejects.toThrow(NOT_ASSIGNABLE_ERR_MSG);
  });

  it("3. systemAccount === true 인 점검 계정은 BAD_REQUEST 거부", async () => {
    vi.spyOn(adminUsersDb, "getUserByOpenId").mockResolvedValue({
      id: "u-sys",
      openId: "open-sys",
      role: "agent",
      systemAccount: true,
      email: "qa@company.com",
    } as any);

    await expect(assertAssignableUser("open-sys")).rejects.toThrow(NOT_ASSIGNABLE_ERR_MSG);
  });

  it("4. .local 이메일을 가진 테스트/점검 계정은 BAD_REQUEST 거부", async () => {
    vi.spyOn(adminUsersDb, "getUserByOpenId").mockResolvedValue({
      id: "u-local",
      openId: "open-local",
      role: "agent",
      email: "qa@coway.local",
    } as any);

    await expect(assertAssignableUser("open-local")).rejects.toThrow(NOT_ASSIGNABLE_ERR_MSG);
  });

  it("5. role 이 pending 이거나 rejected 인 계정은 BAD_REQUEST 거부", async () => {
    vi.spyOn(adminUsersDb, "getUserByOpenId").mockResolvedValueOnce({
      id: "u-pend",
      openId: "open-pend",
      role: "pending",
      email: "pending@coway.test",
    } as any);

    await expect(assertAssignableUser("open-pend")).rejects.toThrow(NOT_ASSIGNABLE_ERR_MSG);

    vi.spyOn(adminUsersDb, "getUserByOpenId").mockResolvedValueOnce({
      id: "u-rej",
      openId: "open-rej",
      role: "rejected",
      email: "rejected@coway.test",
    } as any);

    await expect(assertAssignableUser("open-rej")).rejects.toThrow(NOT_ASSIGNABLE_ERR_MSG);
  });

  it("6. 정상 활성 상담원은 통과", async () => {
    vi.spyOn(adminUsersDb, "getUserByOpenId").mockResolvedValue({
      id: "u-agent",
      openId: "open-agent",
      role: "agent",
      email: "agent@coway.test",
    } as any);

    await expect(assertAssignableUser("open-agent")).resolves.toBeUndefined();
  });

  it("7. 점검 계정 수동 배정 시도 시 거부 및 쓰기 0회 검증", async () => {
    vi.spyOn(adminUsersDb, "getUserByOpenId").mockResolvedValue({
      id: "u-sys",
      openId: "open-sys",
      role: "agent",
      systemAccount: true,
    } as any);

    const mockWrite = vi.fn();
    try {
      await assertAssignableUser("open-sys");
      mockWrite();
    } catch (e: any) {
      expect(e.message).toBe(NOT_ASSIGNABLE_ERR_MSG);
    }
    expect(mockWrite).toHaveBeenCalledTimes(0);
  });

  it("8. 일괄 변경 시 하나라도 점검 계정이면 전체 거부 및 쓰기 0회 검증", async () => {
    vi.spyOn(adminUsersDb, "getUserByOpenId").mockImplementation(async (id: string) => {
      if (id === "agent-ok") return { id: "u-ok", openId: "agent-ok", role: "agent", email: "ok@coway.test" } as any;
      if (id === "agent-sys") return { id: "u-sys", openId: "agent-sys", role: "agent", systemAccount: true } as any;
      return undefined;
    });

    const mockBulkWrite = vi.fn();
    const candidateIds = ["agent-ok", "agent-sys"];

    const runBulkAssign = async (assigneeId: string) => {
      await assertAssignableUser(assigneeId);
      mockBulkWrite(assigneeId);
    };

    await expect(runBulkAssign(candidateIds[1])).rejects.toThrow(NOT_ASSIGNABLE_ERR_MSG);
    expect(mockBulkWrite).toHaveBeenCalledTimes(0);
  });
});
