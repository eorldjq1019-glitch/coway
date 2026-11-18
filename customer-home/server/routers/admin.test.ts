import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "../routers.js";
import type { TrpcContext } from "../_core/context.js";
import type { User } from "../db.js";
import * as adminDb from "../db/admin.js";
import * as retentionDb from "../db/retention.js";
import * as orgDb from "../db/business.org.js";
import * as firebaseToken from "../firebaseToken.js";
import { ENV } from "../_core/env.js";

vi.mock("../firebaseToken.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../firebaseToken.js")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});
vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => (col === "organizationUnits" ? {
      doc: (id: string) => ({ get: async () => ({ id, exists: id === "gangnam", data: () => (id === "gangnam" ? { name: "강남지점", unitType: "branch", code: "GN", active: 1 } : undefined) }) }),
    } : { doc: () => ({ get: async () => ({ exists: false }) }) })),
  },
}));

function makeContext(token: string): TrpcContext {
  return { user: null, req: { headers: { authorization: `Bearer ${token}` } } as unknown as TrpcContext["req"], res: {} as TrpcContext["res"] };
}

describe("A2: admin router RBAC permissions (admin.test.ts)", () => {
  const presidentUser: User = { id: "u-pres", openId: "open-pres", email: "pres@coway.test", role: "president", branchId: "gangnam", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
  const managerUser: User = { id: "u-mgr", openId: "open-mgr", email: "mgr@coway.test", role: "manager", branchId: "gangnam", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
  const pendingUser: User = { id: "u-pending", openId: "open-pending", email: "pending@coway.test", role: "pending", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };

  const users: Record<string, User> = {
    "open-pres": presidentUser,
    "open-mgr": managerUser,
    "open-pending": pendingUser,
  };

  function callerAs(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({ user_id: user.openId, email: user.email ?? undefined, auth_time: Math.floor(Date.now() / 1000) } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId: string) => users[openId]);
  });

  it("(a) manager 토큰으로 approveUser 호출 시 FORBIDDEN 거절", async () => {
    const caller = callerAs(managerUser);
    await expect(caller.admin.approveUser({ openId: "open-pending", role: "agent" })).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("(a) manager 토큰으로 setUserRole 호출 시 FORBIDDEN 거절", async () => {
    const caller = callerAs(managerUser);
    await expect(caller.admin.setUserRole({ openId: "open-pending", role: "agent" })).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("(a) president 토큰으로 approveUser 및 setUserRole 호출 시 성공", async () => {
    vi.spyOn(adminDb, "updateUserRole").mockResolvedValue();
    vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
    vi.spyOn(adminDb, "upsertUser").mockResolvedValue();

    const caller = callerAs(presidentUser);
    const resApprove = await caller.admin.approveUser({ openId: "open-pending", role: "agent" });
    expect(resApprove).toEqual({ success: true });

    const resSetRole = await caller.admin.setUserRole({ openId: "open-pending", role: "manager" });
    expect(resSetRole).toEqual({ success: true });
  });

  it("동급 승격 방어: president가 대상에게 president 권한을 부여하려 하면 거절", async () => {
    const caller = callerAs(presidentUser);
    await expect(caller.admin.setUserRole({ openId: "open-pending", role: "president" })).rejects.toThrow(
      "대표(사장)는 상담원, 팀장, 지점장, 거절 권한만 지정할 수 있습니다."
    );
  });

  it("CL-N2: previewPurgeUser 및 purgeUser RBAC 및 실행 검증", async () => {
    vi.spyOn(adminDb, "countUserActivity").mockResolvedValue(0);
    vi.spyOn(adminDb, "purgeUser").mockResolvedValue();
    vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();

    const managerCaller = callerAs(managerUser);
    await expect(managerCaller.admin.previewPurgeUser({ openId: "open-pending" })).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");

    const presCaller = callerAs(presidentUser);
    const preview = await presCaller.admin.previewPurgeUser({ openId: "open-pending" });
    expect(preview.mode).toBe("hard_delete");
    expect(preview.activityCount).toBe(0);

    const purged = await presCaller.admin.purgeUser({ openId: "open-pending" });
    expect(purged.success).toBe(true);
    expect(purged.mode).toBe("hard_delete");
  });

  it("CL-N2: mergeDuplicateUsers RBAC 및 실행 검증", async () => {
    vi.spyOn(adminDb, "mergeDuplicateUsers").mockResolvedValue();
    vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();

    const managerCaller = callerAs(managerUser);
    await expect(managerCaller.admin.mergeDuplicateUsers({ keepOpenId: "open-pres", dropOpenId: "open-pending" })).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");

    const presCaller = callerAs(presidentUser);
    const res = await presCaller.admin.mergeDuplicateUsers({ keepOpenId: "open-pres", dropOpenId: "open-pending" });
    expect(res.success).toBe(true);
  });

  it("CL-N2: purgeLeadPii RBAC 및 실행 검증", async () => {
    vi.spyOn(retentionDb, "purgeLeadImmediately").mockResolvedValue();
    vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();

    const managerCaller = callerAs(managerUser);
    await expect(managerCaller.admin.purgeLeadPii({ consultationId: "lead-123", reason: "고객 탈퇴 요청" })).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");

    const presCaller = callerAs(presidentUser);
    const res = await presCaller.admin.purgeLeadPii({ consultationId: "lead-123", reason: "고객 탈퇴 요청" });
    expect(res).toEqual({ success: true });
    expect(retentionDb.purgeLeadImmediately).toHaveBeenCalledWith("lead-123", { reason: "고객 탈퇴 요청", actorId: "open-pres" });
  });

  it("CL-BR: manager 토큰으로 setUserBranch 호출 시 FORBIDDEN 거절", async () => {
    const caller = callerAs(managerUser);
    await expect(caller.admin.setUserBranch({ openId: "open-pending", branchId: "gangnam" })).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("CL-BR: 존재하지 않는 branchId로 setUserBranch 호출 시 BAD_REQUEST 거절", async () => {
    vi.spyOn(orgDb, "listOrganizationUnits").mockResolvedValue([{ id: "gangnam", name: "강남지점", unitType: "branch", code: "GN", active: 1, createdAt: new Date() }]);
    await expect(callerAs(presidentUser).admin.setUserBranch({ openId: "open-pending", branchId: "non-existent" })).rejects.toThrow("존재하지 않는 지점입니다.");
  });

  it("CL-BR: president 토큰으로 유효한 branchId로 setUserBranch 호출 시 성공", async () => {
    vi.spyOn(orgDb, "listOrganizationUnits").mockResolvedValue([{ id: "gangnam", name: "강남지점", unitType: "branch", code: "GN", active: 1, createdAt: new Date() }]);
    const upsertSpy = vi.spyOn(adminDb, "upsertUser").mockResolvedValue();
    const auditSpy = vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
    const res = await callerAs(presidentUser).admin.setUserBranch({ openId: "open-pending", branchId: "gangnam" });
    expect(res).toEqual({ success: true });
    expect(upsertSpy).toHaveBeenCalledWith({ openId: "open-pending", branchId: "gangnam" });
    expect(auditSpy).toHaveBeenCalledWith(expect.objectContaining({ action: "user.set_branch", entityId: "open-pending", afterJson: { branchId: "gangnam" } }));
  });

  it("CL-BR: president 토큰으로 branchId null로 setUserBranch 호출 시 지점 해제 성공", async () => {
    const upsertSpy = vi.spyOn(adminDb, "upsertUser").mockResolvedValue();
    const auditSpy = vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
    const res = await callerAs(presidentUser).admin.setUserBranch({ openId: "open-mgr", branchId: null });
    expect(res).toEqual({ success: true });
    expect(upsertSpy).toHaveBeenCalledWith({ openId: "open-mgr", branchId: null });
    expect(auditSpy).toHaveBeenCalledWith(expect.objectContaining({ action: "user.set_branch", entityId: "open-mgr", beforeJson: { branchId: "gangnam" }, afterJson: { branchId: null } }));
  });

  it("forceLogout: 있는 사용자 호출 시 sessionVersion n+1 반환", async () => {
    vi.spyOn(adminDb, "bumpSessionVersion").mockResolvedValue(2);
    const res = await callerAs(presidentUser).admin.forceLogout({ userId: "open-pending" });
    expect(res).toEqual({ sessionVersion: 2 });
  });

  it("forceLogout: 없는 사용자 호출 시 NOT_FOUND 에러 발생", async () => {
    vi.spyOn(adminDb, "bumpSessionVersion").mockRejectedValue(new TRPCError({ code: "NOT_FOUND", message: "세션을 무효화할 사용자를 찾을 수 없습니다." }));
    await expect(callerAs(presidentUser).admin.forceLogout({ userId: "non-existent" })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("auth.me: MFA_ENFORCE='false' 면 mfaEnforced: false 반환 (mfaSetupRequired 는 강제 여부와 무관하게 등록 상태만 반영)", async () => {
    const prev = ENV.mfaEnforce;
    try {
      ENV.mfaEnforce = "false";
      process.env.MFA_ENFORCE = "false";
      const res = await callerAs(presidentUser).auth.me();
      expect(res).toMatchObject({ mfaEnforced: false });
      expect(typeof res?.mfaSetupRequired).toBe("boolean");
    } finally {
      ENV.mfaEnforce = prev;
      delete process.env.MFA_ENFORCE;
    }
  });

  it("auth.me: 미설정(테스트) mfaEnforced: false, MFA_ENFORCE='true' 강제 시 mfaEnforced: true 반환", async () => {
    const prev = ENV.mfaEnforce;
    try {
      ENV.mfaEnforce = "";
      delete process.env.MFA_ENFORCE;
      const resUnset = await callerAs(presidentUser).auth.me();
      expect(resUnset?.mfaEnforced).toBe(false);

      ENV.mfaEnforce = "true";
      process.env.MFA_ENFORCE = "true";
      const resEnforce = await callerAs(presidentUser).auth.me();
      expect(resEnforce).toMatchObject({ mfaEnforced: true, mfaSetupRequired: true });
    } finally {
      ENV.mfaEnforce = prev;
      delete process.env.MFA_ENFORCE;
    }
  });

  it("ME1: admin.me 는 지점 문서의 이름을 branchName 으로 돌려준다", async () => {
    vi.spyOn(orgDb, "listOrganizationUnits").mockResolvedValue([{ id: "gangnam", name: "강남지점", unitType: "branch", code: "GN", parentId: null, active: 1, createdAt: new Date() }]);
    const res = await callerAs(managerUser).admin.me();
    expect(res.branchName).toBe("강남지점");
  });

  it("ME2: 본사 조직이면 (본사) 를 붙인다", async () => {
    vi.spyOn(orgDb, "listOrganizationUnits").mockResolvedValue([{ id: "gangnam", name: "장팀장렌탈", unitType: "headquarters", code: "HQ", parentId: null, active: 1, createdAt: new Date() }]);
    expect((await callerAs(managerUser).admin.me()).branchName).toBe("장팀장렌탈 (본사)");
  });

  it("ME3: 지점 조회가 실패해도 me 는 성공하고 branchName 은 null", async () => {
    vi.spyOn(orgDb, "listOrganizationUnits").mockRejectedValue(new Error("boom"));
    const res = await callerAs(managerUser).admin.me();
    expect(res.role).toBe("manager");
    expect(res.branchName).toBeNull();
  });

  it("ME4: 목록에 없는 지점이면 branchName 은 null 이고 지점 문서를 따로 읽지 않는다", async () => {
    vi.spyOn(orgDb, "listOrganizationUnits").mockResolvedValue([]);
    const fresh = vi.spyOn(orgDb, "getOrganizationUnitFresh");
    const res = await callerAs(managerUser).admin.me();
    expect(res.branchName).toBeNull();
    expect(fresh).not.toHaveBeenCalled();
  });
});
