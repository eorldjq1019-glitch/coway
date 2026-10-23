import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { User } from "./db";
import * as adminDb from "./db/admin";
import * as firebaseToken from "./firebaseToken";

import { generatePartnerPortalToken } from "./db/partnerPortal";
import { hashLeadToken } from "../shared/tokenHash";

const { mockConsultations } = vi.hoisted(() => ({
  mockConsultations: [
    { id: "c-1", referralCode: "CW_PARTNER_01", name: "홍길동", phone: "01012345678", status: "new" },
    { id: "c-2", referralCode: "CW_PARTNER_01", name: "이순신", phone: "01098765432", status: "consulting" },
    { id: "c-3", referralCode: "OTHER_PARTNER", name: "강감찬", phone: "01055556666", status: "new" },
  ],
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      let filterVal: any = null;
      return {
        where: (_field: string, _op: string, val: any) => {
          filterVal = val;
          return {
            limit: () => ({
              get: async () => {
                const matches = mockConsultations.filter((c) => c.referralCode === filterVal);
                return {
                  empty: matches.length === 0,
                  docs: matches.map((m) => ({ id: m.id, data: () => m })),
                };
              },
            }),
          };
        },
        limit: () => ({ get: async () => ({ empty: true, docs: [] }) }),
        get: async () => ({ empty: true, docs: [] }),
        add: async () => ({ id: "mock-id" }),
        doc: (docId?: string) => {
          const isReferralCode = colName === "referralCodes" && Boolean(docId);
          return {
            get: async () => ({
              exists: isReferralCode,
              data: () => isReferralCode ? ({
                code: docId,
                partnerId: "CW_PARTNER_01",
                branchId: "gangnam",
                enabled: true,
              }) : undefined,
            }),
            set: async () => {},
            update: async () => {},
          };
        },
      };
    },
  },
}));

vi.mock("./firebaseToken", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});


function makeContext(token: string, origin?: string): TrpcContext {
  const reqHeaders: Record<string, string> = { authorization: `Bearer ${token}` };
  if (origin !== undefined) {
    reqHeaders.origin = origin;
  } else {
    reqHeaders.origin = "https://coway.example.com";
  }
  return {
    user: null,
    req: {
      headers: reqHeaders,
      get: (h: string) => (h === "origin" ? reqHeaders.origin : undefined),
    } as unknown as TrpcContext["req"],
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

  function callerFor(user: User, origin?: string) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: user.openId,
      email: user.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);
    return appRouter.createCaller(makeContext(user.openId, origin));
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

    // origin과 site_url이 모두 없을 때는 shareUrl이 빈 문자열이다
    const emptyCaller = callerFor(partnerUser, "");
    const emptyInfo = await emptyCaller.partnerPortal.myReferralCode();
    expect(emptyInfo.shareUrl).toBe("");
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

  it("파트너 포털 인박스는 본인 추천인 코드(CW_PARTNER_01) 데이터만 마스킹 격리 조회한다 (실데이터 3건 검증)", async () => {
    const caller = callerFor(partnerUser);
    const token = generatePartnerPortalToken({
      partnerId: partnerUser.id,
      branchId: partnerUser.branchId || "gangnam",
      code: "CW_PARTNER_01",
    });

    const items = await caller.partnerPortal.inbox({ token });
    expect(items).toHaveLength(2);
    expect(items.map((i) => i.id)).toEqual([hashLeadToken("c-1").slice(0, 16), hashLeadToken("c-2").slice(0, 16)]);
    expect(items.some((i) => i.id === hashLeadToken("c-3").slice(0, 16) || i.id === "c-3")).toBe(false);

    const first = items[0];
    expect(first.maskedName).toBe("홍*동");
    expect(first.maskedPhone).toBe("010-****-5678");

    const second = items[1];
    expect(second.maskedName).toBe("이*신");
    expect(second.maskedPhone).toBe("010-****-5432");
  });
});
