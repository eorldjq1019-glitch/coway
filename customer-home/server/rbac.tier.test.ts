import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { User } from "./db";
import { isOwnerClaims } from "./_core/roles";
import { NOT_ADMIN_ERR_MSG } from "../shared/const";
import * as adminDb from "./db/admin";
import * as catalogMediaDb from "./db/catalogMediaAndTags";
import * as firebaseToken from "./firebaseToken";
import * as sessionsDb from "./db/sessions";
import * as partnerReferralsDb from "./db/partnerReferrals";
import * as collections from "./db/collections";
import * as partnerPortalDb from "./db/partnerPortal";
import { ymdKst } from "../shared/kst.js";

vi.mock("./firebaseToken", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        get: vi.fn(async () => ({ exists: true, data: () => ({ branchId: "main", partnerId: "p-1", enabled: true }) })),
        set: vi.fn(async () => {}),
      })),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: vi.fn(async () => ({ docs: [] })),
    })),
  },
}));

vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});


function makeContext(token: string): TrpcContext {
  return {
    user: null,
    req: { headers: { authorization: `Bearer ${token}` } } as unknown as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("RBAC Tier & Permission Security", () => {
  const superAdminUser: User = {
    id: "user-1", openId: "open-super", email: "super@coway.test", role: "super_admin",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const developerUser: User = {
    id: "user-2", openId: "open-dev", email: "dev@coway.test", role: "developer",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const presidentUser: User = {
    id: "user-3", openId: "open-pres", email: "pres@coway.test", role: "president",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const managerUser: User = {
    id: "user-4", openId: "open-mgr", email: "mgr@coway.test", role: "manager", branchId: "main",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const agentUser: User = {
    id: "user-5", openId: "open-agent", email: "agent@coway.test", role: "agent", branchId: "main",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const targetUser: User = {
    id: "user-6", openId: "open-target", email: "target@coway.test", role: "agent",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };

  const usersByOpenId: Record<string, User> = {
    "open-super": superAdminUser,
    "open-dev": developerUser,
    "open-pres": presidentUser,
    "open-mgr": managerUser,
    "open-agent": agentUser,
    "open-target": targetUser,
  };

  function callerAs(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: user.openId,
      email: user.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId: string) => usersByOpenId[openId]);
    vi.spyOn(catalogMediaDb, "listCatalogTags").mockResolvedValue([]);
    vi.spyOn(adminDb, "getSystemConfig").mockResolvedValue(undefined);
    vi.spyOn(collections, "consultationDoc").mockReturnValue({
      set: vi.fn().mockResolvedValue(undefined),
      get: vi.fn().mockResolvedValue({ exists: true, data: () => ({ branchId: "main" }) }),
    } as any);
    vi.spyOn(partnerPortalDb, "resolvePartnerBranchId").mockResolvedValue("main");
  });

  describe("firebaseAdminProcedure tier gate", () => {
    it("blocks agent and allows manager", async () => {
      await expect(callerAs(agentUser).adminOps.tags()).rejects.toThrow(NOT_ADMIN_ERR_MSG);
      const res = await callerAs(managerUser).adminOps.tags();
      expect(res).toEqual([]);
    });
  });

  describe("admin.setUserRole hierarchy & self-change guard", () => {
    it("blocks president from granting president role, but allows super_admin", async () => {
      vi.spyOn(adminDb, "updateUserRole").mockResolvedValue();
      vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();

      await expect(
        callerAs(presidentUser).admin.setUserRole({ openId: "open-target", role: "president" })
      ).rejects.toThrow("대표(사장)는 상담원, 팀장, 지점장, 거절 권한만 지정할 수 있습니다.");

      const result = await callerAs(superAdminUser).admin.setUserRole({ openId: "open-target", role: "president" });
      expect(result).toEqual({ success: true });
    });

    it("blocks changing own role", async () => {
      await expect(
        callerAs(presidentUser).admin.setUserRole({ openId: presidentUser.openId, role: "manager" })
      ).rejects.toThrow("자기 자신의 권한은 변경할 수 없습니다.");
    });
  });

  describe("isOwnerClaims verification", () => {
    const originalEmails = process.env.OWNER_EMAILS;
    afterEach(() => {
      process.env.OWNER_EMAILS = originalEmails;
    });

    it("returns false if email_verified is false, and true when true", () => {
      process.env.OWNER_EMAILS = "owner@coway.test, master@coway.test";
      expect(isOwnerClaims({ email: "owner@coway.test", email_verified: false })).toBe(false);
      expect(isOwnerClaims({ email: "owner@coway.test", email_verified: true })).toBe(true);
      expect(isOwnerClaims({ email: "unknown@coway.test", email_verified: true })).toBe(false);
      expect(isOwnerClaims(null)).toBe(false);
    });
  });

  describe("admin.forceLogout hierarchy guard", () => {
    it("blocks forceLogout on target with higher role rank and allows when rank is lower", async () => {
      vi.spyOn(adminDb, "bumpSessionVersion").mockResolvedValue(2);

      await expect(
        callerAs(presidentUser).admin.forceLogout({ userId: superAdminUser.openId })
      ).rejects.toThrow("자신보다 상위 등급 사용자는 강제 로그아웃할 수 없습니다.");

      await expect(
        callerAs(presidentUser).admin.forceLogout({ userId: developerUser.openId })
      ).rejects.toThrow("자신보다 상위 등급 사용자는 강제 로그아웃할 수 없습니다.");

      const res = await callerAs(superAdminUser).admin.forceLogout({ userId: presidentUser.openId });
      expect(res).toEqual({ sessionVersion: 2 });
    });
  });

  describe("A2: admin.listAssignees vs listUsers tier gate", () => {
    it("allows agent to call listAssignees, but blocks agent from listUsers", async () => {
      vi.spyOn(adminDb, "listAssignees").mockResolvedValue([{ id: "open-agent", name: "상담원", role: "agent", status: "active" }]);
      vi.spyOn(adminDb, "listUsers").mockResolvedValue([]);
      const assignees = await callerAs(agentUser).admin.listAssignees();
      expect(assignees).toHaveLength(1);
      await expect(callerAs(agentUser).admin.listUsers()).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
      const users = await callerAs(presidentUser).admin.listUsers();
      expect(users).toEqual([]);
    });
  });

  describe("A2: partnerAdmin approvePartner manager tier gate", () => {
    it("blocks agent and allows manager", async () => {
      const recordSpy = vi.spyOn(partnerPortalDb, "recordPortalToken").mockResolvedValue(undefined as any);
      const approveSpy = vi.spyOn(partnerReferralsDb, "approveConsultationAsPartner").mockResolvedValue({ code: "RC-TEST" });
      vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
      await expect(callerAs(agentUser).partnerAdmin.approvePartner({ consultationId: "c-1" })).rejects.toThrow(NOT_ADMIN_ERR_MSG);
      expect(approveSpy).toHaveBeenCalledTimes(0);
      expect(recordSpy).toHaveBeenCalledTimes(0);
      const res = await callerAs(managerUser).partnerAdmin.approvePartner({ consultationId: "c-1" });
      expect(res).toMatchObject({ code: "RC-TEST" });
    });
  });

  describe("A2: partnerAdmin activePortalTokens manager tier gate", () => {
    it("blocks agent and allows manager", async () => {
      await expect(callerAs(agentUser).partnerAdmin.activePortalTokens({ partnerId: "p-1" })).rejects.toThrow(NOT_ADMIN_ERR_MSG);
      const res = await callerAs(managerUser).partnerAdmin.activePortalTokens({ partnerId: "p-1" });
      expect(Array.isArray(res)).toBe(true);
    });
  });

  describe("A2: partnerAdmin revokePortalToken manager tier gate", () => {
    it("blocks agent and allows manager", async () => {
      const revokeSpy = vi.spyOn(partnerPortalDb, "revokePortalToken").mockResolvedValue(undefined as any);
      vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
      await expect(callerAs(agentUser).partnerAdmin.revokePortalToken({ jti: "j-1" })).rejects.toThrow(NOT_ADMIN_ERR_MSG);
      expect(revokeSpy).toHaveBeenCalledTimes(0);
      const res = await callerAs(managerUser).partnerAdmin.revokePortalToken({ jti: "j-1" });
      expect(res).toEqual({ success: true });
    });
  });

  describe("A2: partnerPortal issueToken manager tier gate", () => {
    it("blocks agent and allows manager", async () => {
      const recordSpy = vi.spyOn(partnerPortalDb, "recordPortalToken").mockResolvedValue(undefined as any);
      vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
      await expect(callerAs(agentUser).partnerPortal.issueToken({ partnerId: "p-1", branchId: "main", code: "C1" })).rejects.toThrow(NOT_ADMIN_ERR_MSG);
      expect(recordSpy).toHaveBeenCalledTimes(0);
      const res = await callerAs(managerUser).partnerPortal.issueToken({ partnerId: "p-1", branchId: "main", code: "C1" });
      expect(res.token).toBeDefined();
    });
  });

  describe("A2: systemConfigs.save tier gates", () => {
    it("blocks agent from saving any config", async () => {
      await expect(callerAs(agentUser).systemConfigs.save({ key: "theme", valueJson: "dark" })).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
    });

    it("일반 설정은 대표 이상만, 비밀 설정은 개발자만 저장할 수 있다", async () => {
      vi.spyOn(adminDb, "setSystemConfig").mockResolvedValue();
      vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
      await expect(
        callerAs(managerUser).systemConfigs.save({ key: "theme", valueJson: "dark", isSecret: 0 })
      ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
      const presThemeRes = await callerAs(presidentUser).systemConfigs.save({ key: "theme", valueJson: "dark", isSecret: 0 });
      expect(presThemeRes).toEqual({ success: true });
      await expect(
        callerAs(managerUser).systemConfigs.save({ key: "api_key", valueJson: "secret", isSecret: 1 })
      ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
      // 대표도 API 키는 저장할 수 없다(사장님 결정 2026-09-08: 개발자 센터 전용).
      await expect(
        callerAs(presidentUser).systemConfigs.save({ key: "api_key", valueJson: "secret", isSecret: 1 })
      ).rejects.toThrow("[보안 차단] API 키 및 비밀 설정은 개발자 센터에서만 수정할 수 있습니다.");
      const devRes = await callerAs(superAdminUser).systemConfigs.save({ key: "api_key", valueJson: "secret", isSecret: 1 });
      expect(devRes).toEqual({ success: true });
    });
  });

  describe("A2: session management (mySessions, revokeSession)", () => {
    it("allows agent to view and revoke own session", async () => {
      vi.spyOn(sessionsDb, "listSessionsOfUser").mockResolvedValue([
        { id: "sid-1", ua: "Chrome", createdAt: new Date(), lastActiveAt: new Date(), revoked: false },
      ]);
      vi.spyOn(sessionsDb, "revokeSessionDoc").mockResolvedValue();
      const list = await callerAs(agentUser).admin.mySessions();
      expect(list).toHaveLength(1);
      const res = await callerAs(agentUser).admin.revokeSession({ sid: "sid-1" });
      expect(res).toEqual({ success: true });
    });
  });
  describe("AS1: setAssignPause tier gate & date validation", () => {
    it("blocks agent and manager (FORBIDDEN), allows president", async () => {
      vi.spyOn(adminDb, "upsertUser").mockResolvedValue(undefined as any);
      vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();

      const pauseDate = ymdKst(new Date(Date.now() + 30 * 86400000));

      await expect(
        callerAs(agentUser).admin.setAssignPause({ userId: "open-target", until: pauseDate })
      ).rejects.toThrow();

      await expect(
        callerAs(managerUser).admin.setAssignPause({ userId: "open-target", until: pauseDate })
      ).rejects.toThrow();

      const res = await callerAs(presidentUser).admin.setAssignPause({ userId: "open-target", until: pauseDate });
      expect(res).toEqual({ success: true, assignPausedUntil: pauseDate, assignPauseFrom: ymdKst(new Date()) });
    });

    it("rejects past dates with BAD_REQUEST", async () => {
      await expect(
        callerAs(presidentUser).admin.setAssignPause({ userId: "open-target", until: "2020-01-01" })
      ).rejects.toThrow("과거 날짜는 지정할 수 없습니다.");
    });

    it("allows clearing pause with null", async () => {
      vi.spyOn(adminDb, "upsertUser").mockResolvedValue(undefined as any);
      vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
      const res = await callerAs(presidentUser).admin.setAssignPause({ userId: "open-target", until: null });
      expect(res).toEqual({ success: true, assignPausedUntil: null, assignPauseFrom: null });
    });
  });
});
