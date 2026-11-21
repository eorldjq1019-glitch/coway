import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { User } from "./db";
import { NOT_ADMIN_ERR_MSG } from "../shared/const";
import * as adminDb from "./db/admin";
import * as catalogDb from "./db/catalog";
import * as firebaseToken from "./firebaseToken";

// requireFirebaseUser (server/_core/trpc.ts) verifies the bearer token itself and
// looks up the caller's live role from Firestore — it does NOT trust ctx.user.
// So tests must mock verifyFirebaseIdToken + getUserByOpenId, not just ctx.user.
vi.mock("./firebaseToken", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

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

describe("Admin Access Control & Approval Workflow", () => {
  const superAdminUser: User = {
    id: "user-1", openId: "open-super", email: "super@coway.test", role: "super_admin",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const managerUser: User = {
    id: "user-2", openId: "open-mgr", email: "mgr@coway.test", role: "manager",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const agentUser: User = {
    id: "user-3", openId: "open-agent", email: "agent@coway.test", role: "agent",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const pendingUser: User = {
    id: "user-4", openId: "open-pending", email: "pending@coway.test", role: "pending",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const rejectedUser: User = {
    id: "user-5", openId: "open-rejected", email: "rejected@coway.test", role: "rejected",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };

  const usersByOpenId: Record<string, User> = {
    "open-super": superAdminUser,
    "open-mgr": managerUser,
    "open-agent": agentUser,
    "open-pending": pendingUser,
    "open-rejected": rejectedUser,
  };

  // Caller identity is authenticated as whichever user's openId is used as the token.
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
    vi.spyOn(catalogDb, "listAllAdminProducts").mockResolvedValue([]);
  });

  describe("admin.setUserRole security checks", () => {
    it("rejects super_admin in role input enum (schema-level protection against privilege escalation)", async () => {
      const caller = callerAs(superAdminUser);
      await expect(
        // @ts-expect-error - "super_admin" is intentionally excluded from schema
        caller.admin.setUserRole({ openId: "open-pending", role: "super_admin" })
      ).rejects.toThrow();
    });

    it("rejects modifying an existing super_admin user", async () => {
      const caller = callerAs(superAdminUser);
      await expect(
        caller.admin.setUserRole({ openId: "open-super", role: "agent" })
      ).rejects.toThrow("개발자(시스템 총괄) 계정의 권한은 변경할 수 없습니다.");
    });

    it("allows super_admin to grant agent, manager, rejected, pending roles and creates audit log", async () => {
      const updateSpy = vi.spyOn(adminDb, "updateUserRole").mockResolvedValueOnce();
      const auditSpy = vi.spyOn(adminDb, "createAuditLog").mockResolvedValueOnce();

      const caller = callerAs(superAdminUser);
      const res = await caller.admin.setUserRole({ openId: "open-pending", role: "agent" });

      expect(res).toEqual({ success: true });
      expect(updateSpy).toHaveBeenCalledWith("open-pending", "agent");
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "user.role_change",
          entityType: "user",
          entityId: "open-pending",
        })
      );
    });
  });

  describe("Role-based Procedure Gates", () => {
    it("allows any authed user (including pending) to call admin.me", async () => {
      const caller = callerAs(pendingUser);
      const me = await caller.admin.me();
      expect(me).toEqual({
        openId: "open-pending",
        email: "pending@coway.test",
        role: "pending",
        name: null,
        phone: null,
        menuGrants: {
          dashboard: false,
          inbox: false,
          customers: false,
          insights: false,
          storeSite: false,
          products: false,
          growth: false,
          partnerLeads: false,
          partnerReferrals: false,
          partnerHub: false,
          partnerDashboard: false,
          overview: false,
          branches: false,
          approvals: false,
          system: false,
          pricingRules: false,
          legal: false,
          marketingConsents: false,
          auditLogs: false,
        },
      });
    });

    it("superAdminProcedure blocks agent and manager callers", async () => {
      await expect(callerAs(agentUser).admin.listUsers()).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
      await expect(callerAs(managerUser).admin.listUsers()).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
    });

    it("firebaseAdminProcedure blocks pending and rejected users from adminOps", async () => {
      await expect(callerAs(pendingUser).adminOps.tags()).rejects.toThrow(NOT_ADMIN_ERR_MSG);
      await expect(callerAs(rejectedUser).adminOps.tags()).rejects.toThrow(NOT_ADMIN_ERR_MSG);
    });

    it("agentProcedure blocks pending user with FORBIDDEN and allows approved agent", async () => {
      await expect(callerAs(pendingUser).products.adminList()).rejects.toThrow("승인 대기 중입니다.");
      const res = await callerAs(agentUser).products.adminList();
      expect(res).toBeDefined();
    });

    it("owner 이메일 + role revoked -> UNAUTHORIZED 차단 및 upsertUser 호출 0회", async () => {
      const origOwnerEmails = process.env.OWNER_EMAILS;
      process.env.OWNER_EMAILS = "revoked-owner@coway.test";
      try {
        const revokedOwner: User = {
          id: "user-revoked-owner",
          openId: "open-revoked-owner",
          email: "revoked-owner@coway.test",
          role: "revoked",
          createdAt: new Date(),
          updatedAt: new Date(),
          lastSignedIn: new Date(),
        };
        usersByOpenId["open-revoked-owner"] = revokedOwner;

        const upsertSpy = vi.spyOn(adminDb, "upsertUser").mockResolvedValue();

        vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValueOnce({
          user_id: "open-revoked-owner",
          email: "revoked-owner@coway.test",
          email_verified: true,
          auth_time: Math.floor(Date.now() / 1000),
        } as never);

        const caller = appRouter.createCaller(makeContext("open-revoked-owner"));
        await expect(caller.admin.me()).rejects.toMatchObject({
          code: "UNAUTHORIZED",
        });
        expect(upsertSpy).toHaveBeenCalledTimes(0);
      } finally {
        process.env.OWNER_EMAILS = origOwnerEmails;
      }
    });

    it("auth_time 없는 토큰은 invalidatedAt이 없어도 UNAUTHORIZED 차단된다", async () => {
      vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValueOnce({
        user_id: agentUser.openId,
        email: agentUser.email ?? undefined,
      } as never);

      const caller = appRouter.createCaller(makeContext(agentUser.openId));
      await expect(caller.admin.me()).rejects.toMatchObject({
        code: "UNAUTHORIZED",
      });
    });
  });
});
