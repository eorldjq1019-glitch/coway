import { describe, it, expect, vi } from "vitest";
import { TRPCError } from "@trpc/server";

vi.mock("../db/admin.js", () => ({
  listAuditLogs: vi.fn().mockResolvedValue([
    { id: "log-1", actorId: "u1", action: "test", timestamp: new Date() },
  ]),
}));

vi.mock("../db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue({ id: "audit-1" }),
}));

import { auditLogsRouter } from "./auditLogsRouter.js";

function createCaller(role: string, branchId = "branch-1", openId = "user-1") {
  return auditLogsRouter.createCaller({
    user: { openId, role, branchId, name: "Tester", email: "test@example.com" } as any,
    claims: { role, branchId },
    role,
    branchId,
  } as any);
}

describe("auditLogsRouter RBAC elevation", () => {
  it("rejects manager role on list query with FORBIDDEN", async () => {
    const caller = createCaller("manager");
    await expect(caller.list({ limit: 10 })).rejects.toThrow(TRPCError);
    await expect(caller.list({ limit: 10 })).rejects.toThrow(
      "사장님(대표) 이상의 권한이 필요합니다."
    );
  });

  it("rejects agent role on list query with FORBIDDEN", async () => {
    const caller = createCaller("agent");
    await expect(caller.list({ limit: 10 })).rejects.toThrow(
      "사장님(대표) 이상의 권한이 필요합니다."
    );
  });

  it("allows president role on list query", async () => {
    const caller = createCaller("president");
    const result = await caller.list({ limit: 10 });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("log-1");
  });

  it("allows super_admin role on list query", async () => {
    const caller = createCaller("super_admin");
    const result = await caller.list({ limit: 10 });
    expect(result).toHaveLength(1);
  });
});
