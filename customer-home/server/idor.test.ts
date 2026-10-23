import { beforeEach, describe, expect, it, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "./routers.js";
import * as firebaseToken from "./firebaseToken.js";
import * as adminDb from "./db/admin.js";
import * as dbModule from "./db.js";
import * as crmDb from "./db/crm.js";
import * as intakePacketsDb from "./db/intakePackets.js";
import * as partnerPortalDb from "./db/partnerPortal.js";
import { User } from "./db.js";

vi.mock("./firebaseToken.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken.js")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn((code?: string) => ({
        get: vi.fn(async () => ({
          exists: true,
          data: () => ({ code: code ?? "REC123", partnerId: "partner-001", enabled: true, branchId: "branch-01" }),
        })),
      })),
    })),
  },
}));

vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});


function createPublicContext() {
  return {
    user: null,
    req: { headers: {}, ip: "127.0.0.1" } as any,
    res: {} as any,
  };
}

function createAuthContext(openId: string) {
  return {
    user: null,
    req: { headers: { authorization: `Bearer ${openId}` }, ip: "127.0.0.1" } as any,
    res: {} as any,
  };
}

describe("IDOR & Public Procedure Lockdown (M34a)", () => {
  const agentUser: User = {
    id: "user-agent",
    openId: "open-agent",
    email: "agent@coway.test",
    role: "agent",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const managerUser: User = {
    id: "user-mgr",
    openId: "open-mgr",
    email: "mgr@coway.test",
    role: "manager",
    branchId: "branch-01",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const usersByOpenId: Record<string, User> = {
    "open-agent": agentUser,
    "open-mgr": managerUser,
  };

  function callerAs(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: user.openId,
      email: user.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);
    return appRouter.createCaller(createAuthContext(user.openId));
  }

  const validToken = "valid-portal-token-48-characters-long-example";
  const expiredToken = "expired-portal-token-48-characters-long-ex";
  const dummyConsultationId = "consultation-doc-id-12345";

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(partnerPortalDb, "recordPortalToken").mockResolvedValue(undefined);
    vi.spyOn(partnerPortalDb, "resolvePartnerBranchId").mockResolvedValue("branch-01");
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId: string) => usersByOpenId[openId]);
    vi.spyOn(dbModule, "createAuditLog").mockResolvedValue("audit-123" as any);
    vi.spyOn(crmDb, "getConsultationRequestByPortalToken").mockImplementation(async (token: string) => {
      if (token === validToken) {
        return {
          id: dummyConsultationId,
          name: "홍길동",
          phone: "01012345678",
          portalToken: validToken,
          portalExpiresAt: new Date(Date.now() + 86400000),
        } as any;
      }
      // token이 consultationId이거나 expiredToken이면 null 반환
      return null;
    });
  });

  describe("IDOR Prevention: consultationId cannot be used directly in public procedures", () => {
    it("(a) 존재하는 consultationId를 portalToken으로 넘기면 NOT_FOUND 에러 발생", async () => {
      const publicCaller = appRouter.createCaller(createPublicContext());
      const testCases = [
        () => publicCaller.intake.getPacket({ portalToken: dummyConsultationId + "-padding-to-24-chars" }),
        () => publicCaller.portalMessages.list({ portalToken: dummyConsultationId + "-padding-to-24-chars" }),
        () => publicCaller.adminQuotes.getLatest({ portalToken: dummyConsultationId + "-padding-to-24-chars" }),
        () => publicCaller.appointments.getSatisfaction({ portalToken: dummyConsultationId + "-padding-to-24-chars" }),
      ];

      for (const call of testCases) {
        try {
          await call();
          expect.unreachable("IDOR 호출이 차단되어야 합니다.");
        } catch (err: any) {
          expect(err).toBeInstanceOf(TRPCError);
          expect(err.code).toBe("NOT_FOUND");
        }
      }
    });

    it("(b) 올바른 portalToken이면 정상 조회 성공", async () => {
      vi.spyOn(intakePacketsDb, "getIntakePacket").mockResolvedValue({
        consultationId: dummyConsultationId,
        contractorType: "individual",
        values: { customerName: "홍길동" },
        isReady: true,
        hqOrderedFields: [],
      } as any);

      const publicCaller = appRouter.createCaller(createPublicContext());
      const res = await publicCaller.intake.getPacket({ portalToken: validToken });
      expect(res).toBeDefined();
      expect(res.consultationId).toBe(dummyConsultationId);
    });

    it("(c) 만료 토큰을 넘기면 NOT_FOUND 에러 발생", async () => {
      const publicCaller = appRouter.createCaller(createPublicContext());
      try {
        await publicCaller.intake.getPacket({ portalToken: expiredToken });
        expect.unreachable("만료 토큰은 차단되어야 합니다.");
      } catch (err: any) {
        expect(err).toBeInstanceOf(TRPCError);
        expect(err.code).toBe("NOT_FOUND");
      }

      try {
        await publicCaller.appointments.getLatestEstimate({ portalToken: expiredToken });
        expect.unreachable("만료 토큰은 차단되어야 합니다.");
      } catch (err: any) {
        expect(err).toBeInstanceOf(TRPCError);
        expect(err.code).toBe("NOT_FOUND");
      }
    });
  });

  describe("Partner Portal issueToken privilege escalation prevention", () => {
    it("(d) agent 권한으로 issueToken 호출 시 FORBIDDEN 에러 발생, manager는 성공", async () => {
      // agent 호출 -> FORBIDDEN
      try {
        await callerAs(agentUser).partnerPortal.issueToken({
          partnerId: "partner-001",
          branchId: "branch-01",
          code: "REC123",
        });
        expect.unreachable("agent 권한으로 issueToken 호출 시 거부되어야 합니다.");
      } catch (err: any) {
        expect(err).toBeInstanceOf(TRPCError);
        expect(err.code).toBe("FORBIDDEN");
      }

      // manager 호출 -> 성공
      const res = await callerAs(managerUser).partnerPortal.issueToken({
        partnerId: "partner-001",
        branchId: "branch-01",
        code: "REC123",
      });
      expect(res.token).toBeDefined();
      expect(res.expiresInDays).toBe(30);
    });
  });
});
