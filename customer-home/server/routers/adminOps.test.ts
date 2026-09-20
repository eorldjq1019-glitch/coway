import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    deleteOrganizationUnit: vi.fn(),
    createAuditLog: vi.fn(),
  };
});

import { adminOpsRouter } from "./adminOps.js";
import { deleteOrganizationUnit, createAuditLog } from "../db.js";

describe("adminOpsRouter — deleteOrganizationUnit RBAC", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("manager(팀장) 권한으로 deleteOrganizationUnit 호출 시 403 FORBIDDEN 발생", async () => {
    const caller = adminOpsRouter.createCaller({
      user: { openId: "mgr-1", role: "manager", branchId: "gangnam" },
    } as any);

    await expect(caller.deleteOrganizationUnit({ id: "org-1" })).rejects.toThrow(
      "사장님(대표) 이상의 권한이 필요합니다.",
    );
    expect(deleteOrganizationUnit).not.toHaveBeenCalled();
    expect(createAuditLog).not.toHaveBeenCalled();
  });

  it("president(사장) 권한으로 deleteOrganizationUnit 호출 시 정상 삭제 및 감사로그 기록", async () => {
    vi.mocked(deleteOrganizationUnit).mockResolvedValueOnce(undefined as never);
    vi.mocked(createAuditLog).mockResolvedValueOnce(undefined as never);

    const caller = adminOpsRouter.createCaller({
      user: { openId: "pres-1", email: "pres@coway.test", role: "president", branchId: "hq" },
    } as any);

    const result = await caller.deleteOrganizationUnit({ id: "org-1" });

    expect(result).toEqual({ success: true });
    expect(deleteOrganizationUnit).toHaveBeenCalledWith("org-1");
    expect(createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "pres-1",
        actorEmail: "pres@coway.test",
        action: "organization.delete",
        entityType: "organization_unit",
        entityId: "org-1",
      }),
    );
  });
});
