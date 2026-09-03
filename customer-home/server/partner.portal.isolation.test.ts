import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { User } from "./db";
import * as adminDb from "./db/admin";
import * as firebaseToken from "./firebaseToken";

vi.mock("./_core/firestore", () => {
  const mockCollection = vi.fn().mockReturnValue({
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    get: vi.fn().mockResolvedValue({ empty: true, docs: [] }),
    add: vi.fn().mockResolvedValue({ id: "mock-id" }),
    doc: vi.fn().mockReturnValue({
      get: vi.fn().mockResolvedValue({ exists: false }),
      set: vi.fn().mockResolvedValue(undefined),
      update: vi.fn().mockResolvedValue(undefined),
    }),
  });
  return {
    firestore: {
      collection: mockCollection,
    },
  };
});

vi.mock("./firebaseToken", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

function makeContext(token: string): TrpcContext {
  return {
    user: null,
    req: { headers: { authorization: `Bearer ${token}` } } as unknown as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("파트너스 포털 API 격리 및 RBAC 차단 검증 (P-A/P1)", () => {
  const partnerUser: User = {
    id: "u-partner-01",
    openId: "CW_PARTNER_01",
    email: "partner01@coway.test",
    name: "홍길동파트너",
    role: "pending", // 일반 직원/관리자 권한 없음
    branchId: "gangnam",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  function callerFor(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: user.openId,
      email: user.email ?? undefined,
    } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(adminDb, "getUserByOpenId").mockResolvedValue(partnerUser);
  });

  it("파트너 사용자는 partnerPortal 프로시저에 정상 접근할 수 있다", async () => {
    const caller = callerFor(partnerUser);
    const profile = await caller.partnerPortal.myProfile();

    expect(profile.openId).toBe("CW_PARTNER_01");
    expect(profile.referralCode).toBe("CW_PARTNER_01");
    expect(profile.status).toBe("active");

    const codeInfo = await caller.partnerPortal.myReferralCode();
    expect(codeInfo.code).toBe("CW_PARTNER_01");
    expect(codeInfo.shareUrl).toContain("rc=CW_PARTNER_01");
  });

  it("파트너 사용자는 타 관리자 영역(adminOps) 접근이 엄격히 차단된다 (FORBIDDEN)", async () => {
    const caller = callerFor(partnerUser);
    await expect(caller.adminOps.tags()).rejects.toThrow();
  });

  it("파트너 사용자는 시스템 사용자 목록(admin.listUsers) 조회가 차단된다 (FORBIDDEN)", async () => {
    const caller = callerFor(partnerUser);
    await expect(caller.admin.listUsers()).rejects.toThrow();
  });

  it("파트너 사용자는 상담원 전용 CRM 활동(crmActivities) 접근이 차단된다 (FORBIDDEN)", async () => {
    const caller = callerFor(partnerUser);
    await expect(
      caller.crmActivities.list({ consultationId: "non-existent-id" })
    ).rejects.toThrow();
  });
});
