import { describe, expect, it, vi, beforeEach } from "vitest";
import { computePhoneHash } from "../db/leadCrypto.js";

const mockAssertRateLimit = vi.fn();
vi.mock("../rateLimit.js", () => ({
  assertRateLimit: (...args: any[]) => mockAssertRateLimit(...args),
}));

const mockCreatePartnerAppNotification = vi.fn();
vi.mock("../db/partnerAnalytics.js", () => ({
  createPartnerAppNotification: (...args: any[]) => mockCreatePartnerAppNotification(...args),
}));

let mockDb: Record<string, any> = {};

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      if (colName === "consultationRequests") {
        return {
          doc: (id: string) => ({
            get: async () => ({
              exists: Boolean(mockDb[id]),
              id,
              data: () => mockDb[id],
            }),
            set: async (data: any, opt?: any) => {
              if (opt?.merge) {
                mockDb[id] = { ...(mockDb[id] || {}), ...data };
              } else {
                mockDb[id] = { ...data };
              }
            },
            update: async (patch: any) => {
              if (mockDb[id]) {
                Object.assign(mockDb[id], patch);
              }
            },
          }),
          where: (field: string, _op: string, val: any) => {
            const queryObj: any = {
              limit: () => queryObj,
              get: async () => {
                const matched = Object.entries(mockDb)
                  .filter(([, v]) => v[field] === val)
                  .map(([id, data]) => ({
                    id,
                    data: () => data,
                    ...data,
                  }));
                return {
                  empty: matched.length === 0,
                  docs: matched,
                };
              },
            };
            return queryObj;
          },
        };
      }
      return {
        doc: (id: string) => ({
          get: async () => ({ exists: false, id, data: () => null }),
          set: async () => {},
        }),
      };
    },
  },
}));

import { partnerPortalReissueRouter } from "./partnerPortalReissue.js";

describe("partnerPortalReissueRouter.request", () => {
  beforeEach(() => {
    mockDb = {};
    mockAssertRateLimit.mockReset();
    mockCreatePartnerAppNotification.mockReset();
  });

  const caller = partnerPortalReissueRouter.createCaller({
    req: { ip: "127.0.0.1" },
  } as any);

  it("(a) 승인된 파트너 지원서(isPartnerApplicantDoc 참, partnerApprovalStatus 'approved')가 그 번호 해시로 있으면 문서에 portalReissueRequestedAt 기록 1회 + 알림 생성 1회", async () => {
    const phone = "010-1234-5678";
    const normPhone = "01012345678";
    const phoneHash = computePhoneHash(normPhone);

    mockDb["lead-1"] = {
      id: "lead-1",
      phone: normPhone,
      phoneHash,
      isPartnerApplication: true,
      partnerApprovalStatus: "approved",
      branchId: "gangnam",
      createdAt: new Date("2026-10-01"),
    };

    const res = await caller.request({ phone });
    expect(res).toEqual({ ok: true });

    expect(mockDb["lead-1"].portalReissueRequestedAt).toBeDefined();
    expect(mockDb["lead-1"].updatedAt).toBeDefined();

    expect(mockCreatePartnerAppNotification).toHaveBeenCalledTimes(1);
    expect(mockCreatePartnerAppNotification).toHaveBeenCalledWith({
      targetRole: "manager",
      type: "partner_portal_reissue",
      title: "세컨드잡 포털 링크 재발급 요청",
      body: null,
      actionUrl: "/partner/p/lead-1",
      branchId: "gangnam",
    });
  });

  it("(b) 번호가 없으면 쓰기 0회·알림 0회이고 응답은 { ok: true }", async () => {
    const res = await caller.request({ phone: "010-9999-9999" });
    expect(res).toEqual({ ok: true });
    expect(mockCreatePartnerAppNotification).toHaveBeenCalledTimes(0);
    expect(Object.keys(mockDb).length).toBe(0);
  });

  it("(c) 지원서는 있는데 승인 전(pending·rejected) → 쓰기 0·알림 0·같은 응답", async () => {
    const phone = "010-1111-2222";
    const normPhone = "01011112222";
    const phoneHash = computePhoneHash(normPhone);

    mockDb["lead-pending"] = {
      id: "lead-pending",
      phone: normPhone,
      phoneHash,
      isPartnerApplication: true,
      partnerApprovalStatus: "pending",
      branchId: "gangnam",
      createdAt: new Date("2026-10-01"),
    };

    const res = await caller.request({ phone });
    expect(res).toEqual({ ok: true });
    expect(mockDb["lead-pending"].portalReissueRequestedAt).toBeUndefined();
    expect(mockCreatePartnerAppNotification).toHaveBeenCalledTimes(0);
  });

  it("(d) 고객 상담 문서(파트너 지원서 아님)만 있으면 쓰기 0·알림 0", async () => {
    const phone = "010-3333-4444";
    const normPhone = "01033334444";
    const phoneHash = computePhoneHash(normPhone);

    mockDb["lead-customer"] = {
      id: "lead-customer",
      phone: normPhone,
      phoneHash,
      isPartnerApplication: false,
      branchId: "gangnam",
      createdAt: new Date("2026-10-01"),
    };

    const res = await caller.request({ phone });
    expect(res).toEqual({ ok: true });
    expect(mockDb["lead-customer"].portalReissueRequestedAt).toBeUndefined();
    expect(mockCreatePartnerAppNotification).toHaveBeenCalledTimes(0);
  });

  it("(e) assertRateLimit 이 ip 키·번호 해시 키로 각각 불린다(3회/시간)", async () => {
    const phone = "010-5555-6666";
    await caller.request({ phone });

    expect(mockAssertRateLimit).toHaveBeenCalledTimes(2);
    expect(mockAssertRateLimit).toHaveBeenCalledWith(
      "reissue-partner-ip:127.0.0.1",
      { maxRequests: 3, windowMs: 60 * 60 * 1000 }
    );
    const normPhone = "01055556666";
    const phoneHash = computePhoneHash(normPhone).slice(0, 16);
    expect(mockAssertRateLimit).toHaveBeenCalledWith(
      `reissue-partner-ph:${phoneHash}`,
      { maxRequests: 3, windowMs: 60 * 60 * 1000 }
    );
  });

  it("(f) 같은 번호로 여러 승인 문서면 createdAt 최신 1건에만 기록", async () => {
    const phone = "010-7777-8888";
    const normPhone = "01077778888";
    const phoneHash = computePhoneHash(normPhone);

    mockDb["lead-old"] = {
      id: "lead-old",
      phone: normPhone,
      phoneHash,
      isPartnerApplication: true,
      partnerApprovalStatus: "approved",
      branchId: "gangnam",
      createdAt: new Date("2026-08-01"),
    };
    mockDb["lead-new"] = {
      id: "lead-new",
      phone: normPhone,
      phoneHash,
      isPartnerApplication: true,
      partnerApprovalStatus: "approved",
      branchId: "gangnam",
      createdAt: new Date("2026-10-15"),
    };

    const res = await caller.request({ phone });
    expect(res).toEqual({ ok: true });

    expect(mockDb["lead-old"].portalReissueRequestedAt).toBeUndefined();
    expect(mockDb["lead-new"].portalReissueRequestedAt).toBeDefined();
    expect(mockCreatePartnerAppNotification).toHaveBeenCalledTimes(1);
    expect(mockCreatePartnerAppNotification).toHaveBeenCalledWith(
      expect.objectContaining({ actionUrl: "/partner/p/lead-new" })
    );
  });
});
