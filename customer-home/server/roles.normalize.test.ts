import { describe, it, expect } from "vitest";
import { normalizeRole } from "./_core/roles.js";
import { router, developerProcedure, superAdminProcedure } from "./_core/trpc.js";
import type { TrpcContext } from "./_core/context.js";
import type { User } from "./db.js";

const testProcedureRouter = router({
  checkDev: developerProcedure.query(() => ({ ok: true, access: "developer" })),
  checkSuperAdmin: superAdminProcedure.query(() => ({ ok: true, access: "super_admin" })),
});

function createMockContext(user: Partial<User> & { role: any }): TrpcContext {
  return {
    req: { headers: {} } as any,
    res: {} as any,
    user: {
      id: "test-user-id",
      openId: "test-open-id",
      email: "test@coway.test",
      name: "테스트 사용자",
      phone: "010-1234-5678",
      branchId: "gangnam",
      workStatus: "active",
      requestedRole: null,
      sessionVersion: 1,
      loginMethod: "email",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
      ...user,
    } as User,
  };
}

describe("M56-D: developer alias normalization & procedure access", () => {
  it("normalizeRole maps 'developer' string to 'super_admin'", () => {
    expect(normalizeRole("developer")).toBe("super_admin");
    expect(normalizeRole("super_admin")).toBe("super_admin");
    expect(normalizeRole("president")).toBe("president");
    expect(normalizeRole("manager")).toBe("manager");
    expect(normalizeRole("agent")).toBe("agent");
    expect(normalizeRole(null)).toBe("pending");
    expect(normalizeRole(undefined)).toBe("pending");
  });

  it("(a) Firestore user 문서 role: 'developer'로 로그인한 ctx가 developerProcedure·superAdminProcedure 통과", async () => {
    // Simulate incoming user from Firestore with legacy "developer" role
    const devCtx = createMockContext({ role: "developer" as any });
    const caller = testProcedureRouter.createCaller(devCtx);

    const devResult = await caller.checkDev();
    expect(devResult).toEqual({ ok: true, access: "developer" });

    const superResult = await caller.checkSuperAdmin();
    expect(superResult).toEqual({ ok: true, access: "super_admin" });

    // Verify context user role was normalized to super_admin in-place
    expect(devCtx.user?.role).toBe("super_admin");
  });

  it("(b) role: 'president'는 superAdminProcedure 거부 (FORBIDDEN)", async () => {
    const presCtx = createMockContext({ role: "president" });
    const caller = testProcedureRouter.createCaller(presCtx);

    // president is not super_admin
    await expect(caller.checkSuperAdmin()).rejects.toThrow("최고관리자 권한이 필요합니다.");
  });

  it("role: 'manager' 및 'agent'는 developerProcedure 및 superAdminProcedure 모두 거부 (FORBIDDEN)", async () => {
    const mgrCaller = testProcedureRouter.createCaller(createMockContext({ role: "manager" }));
    await expect(mgrCaller.checkDev()).rejects.toThrow("개발자(시스템 총괄) 권한이 필요합니다.");
    await expect(mgrCaller.checkSuperAdmin()).rejects.toThrow("최고관리자 권한이 필요합니다.");

    const agentCaller = testProcedureRouter.createCaller(createMockContext({ role: "agent" }));
    await expect(agentCaller.checkDev()).rejects.toThrow("개발자(시스템 총괄) 권한이 필요합니다.");
    await expect(agentCaller.checkSuperAdmin()).rejects.toThrow("최고관리자 권한이 필요합니다.");
  });

  it("role: 'pending' 및 미지 값(unknown)은 superAdminProcedure 거부", async () => {
    const pendingCaller = testProcedureRouter.createCaller(createMockContext({ role: "pending" as any }));
    await expect(pendingCaller.checkSuperAdmin()).rejects.toThrow("최고관리자 권한이 필요합니다.");

    const unknownCaller = testProcedureRouter.createCaller(createMockContext({ role: "unknown_custom_role" as any }));
    await expect(unknownCaller.checkSuperAdmin()).rejects.toThrow("최고관리자 권한이 필요합니다.");
  });
});
