import { describe, expect, it, vi, beforeEach } from "vitest";
vi.mock("./db/featureFlags.js", async (orig) => { const m = await orig<typeof import("./db/featureFlags.js")>(); return { ...m, listFeatureFlagsWithState: async () => ({ flags: m.DEFAULT_FLAGS, state: "fresh" as const }) }; });
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { User } from "./db";
import * as adminDb from "./db/admin";
import * as collections from "./db/collections";
import * as partnerReferralsDb from "./db/partnerReferrals";
import * as partnerPortalDb from "./db/partnerPortal.js";
import * as firebaseToken from "./firebaseToken";
import { NOT_ADMIN_ERR_MSG } from "../shared/const.js";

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

describe("파트너스 승인 시 추천인 코드 자동 발급 및 멱등성 테스트 (D1/R18)", () => {
  const managerUser: User = {
    id: "user-mgr",
    openId: "open-mgr",
    email: "manager@coway.test",
    name: "지점장",
    role: "manager",
    branchId: "main",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  function caller() {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: managerUser.openId,
      email: managerUser.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);
    return appRouter.createCaller(makeContext(managerUser.openId));
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(partnerPortalDb, "recordPortalToken").mockResolvedValue(undefined);
    vi.spyOn(adminDb, "getUserByOpenId").mockResolvedValue(managerUser);
    vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
    vi.spyOn(collections, "consultationDoc").mockReturnValue({
      set: vi.fn().mockResolvedValue(undefined),
      get: vi.fn().mockResolvedValue({ exists: true, data: () => ({ branchId: "main" }) }),
    } as any);
  });

  it("approvePartner 호출 시 추천인 코드가 자동 생성되어 반환되어야 한다", async () => {
    vi.spyOn(partnerReferralsDb, "approveConsultationAsPartner").mockResolvedValue({
      success: true,
      referralCode: "CW999888",
      code: "CW999888",
    });

    const res = await caller().partnerAdmin.approvePartner({
      consultationId: "partner-lead-1",
    });

    expect(res.success).toBe(true);
    expect(res.referralCode).toBe("CW999888");
  });

  it("이미 승인된 파트너스 승인 재요청 시 기존 코드를 멱등하게 반환해야 한다", async () => {
    vi.spyOn(partnerReferralsDb, "approveConsultationAsPartner").mockResolvedValue({
      success: true,
      referralCode: "CW111222",
      code: "CW111222",
    });

    const res = await caller().partnerAdmin.approvePartner({
      consultationId: "partner-lead-already-approved",
    });

    expect(res.success).toBe(true);
    expect(res.referralCode).toBe("CW111222");
  });

  it("일반 상담원(agent)은 파트너스 승인 권한이 차단되어야 한다", async () => {
    const agentUser: User = {
      ...managerUser,
      id: "user-agent",
      openId: "open-agent",
      role: "agent",
    };
    vi.spyOn(adminDb, "getUserByOpenId").mockResolvedValue(agentUser);
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: agentUser.openId,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);

    await expect(
      appRouter.createCaller(makeContext(agentUser.openId)).partnerAdmin.approvePartner({
        consultationId: "partner-lead-1",
      })
    ).rejects.toThrow(NOT_ADMIN_ERR_MSG);
  });
});
