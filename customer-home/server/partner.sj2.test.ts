import { describe, it, expect, vi, beforeEach } from "vitest";

const mockDocsMap = new Map<string, any[]>();
let customTxMock: any = null;

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((collName: string) => {
      const getDocs = () => mockDocsMap.get(collName) || [];
      return {
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        get: vi.fn().mockImplementation(async () => ({ docs: getDocs() })),
        doc: vi.fn().mockReturnValue({
          update: vi.fn().mockResolvedValue({}),
          get: vi.fn().mockResolvedValue({ exists: false, data: () => null }),
        }),
      };
    }),
    runTransaction: vi.fn().mockImplementation(async (cb: any) => {
      if (customTxMock) return cb(customTxMock);
      return cb({
        get: vi.fn().mockResolvedValue({ exists: false }),
        set: vi.fn(),
        create: vi.fn(),
      });
    }),
  },
}));

import { getPartnerAdvancedAnalytics } from "./db/partnerAnalytics.js";
import { submitPartnerReview } from "./db/partnerOnboarding.js";
import { runPostCreateEffects } from "./db/consultationPostCreate.js";
import * as dbModule from "./db.js";
import * as autoAssignMod from "./db/autoAssign.js";
import { clearMemo } from "./db/readMemo.js";

describe("PL-SJ2 세컨드잡 백엔드 결함 검증 테스트", () => {
  beforeEach(() => {
    clearMemo();
    mockDocsMap.clear();
    customTxMock = null;
    vi.clearAllMocks();
  });

  describe("1. 캠페인 승인 전환: completed 는 partnerApprovalStatus === 'approved' 만 센다", () => {
    it("status='closed' 이더라도 partnerApprovalStatus 가 approved 가 아니면 completed 로 세지 않고, approved 일 때만 센다", async () => {
      const mockCampaignDocs = [
        {
          id: "camp-1",
          data: () => ({
            name: "테스트 캠페인",
            slug: "test-camp",
            utmCampaign: "test_promo",
            spendKrw: 10000,
            enabled: true,
          }),
        },
      ];

      const mockConsultationDocs = [
        // 1: closed 이지만 partnerApprovalStatus 없음 -> completed 아니어야 함 (기존 버그에서는 completed += 1 됨)
        {
          data: () => ({
            utmCampaign: "test_promo",
            status: "closed",
            partnerApprovalStatus: "pending",
          }),
        },
        // 2: closed 이지만 partnerApprovalStatus = "rejected" -> completed 아니어야 함
        {
          data: () => ({
            utmCampaign: "test_promo",
            status: "closed",
            partnerApprovalStatus: "rejected",
          }),
        },
        // 3: partnerApprovalStatus = "approved" (status는 new) -> completed 여야 함
        {
          data: () => ({
            utmCampaign: "test_promo",
            status: "new",
            partnerApprovalStatus: "approved",
          }),
        },
      ];

      mockDocsMap.set("campaigns", mockCampaignDocs);
      mockDocsMap.set("consultationRequests", mockConsultationDocs);

      const res = await getPartnerAdvancedAnalytics();
      const camp = res.campaigns.find((c) => c.id === "camp-1");
      expect(camp).toBeDefined();
      expect(camp?.leads).toBe(3);
      // 기존 로직은 status === "closed" 로 세어서 2가 됨. 올바른 로직은 approved 인 1개만 카운트.
      expect(camp?.completed).toBe(1);
    });
  });

  describe("2. 심사 알림 문구: '파트너스 승인 완료' 가 아니라 '세컨드잡 심사 의견: 승인 권고' / '보류·거절'", () => {
    it("reviewStatus='approved' 일 때 알림 제목은 '세컨드잡 심사 의견: 승인 권고'", async () => {
      const createdDocs: any[] = [];
      customTxMock = {
        get: vi.fn().mockResolvedValue({ exists: false }),
        set: vi.fn(),
        create: vi.fn().mockImplementation((ref: any, data: any) => {
          createdDocs.push({ ref, data });
        }),
      };

      await submitPartnerReview("partner-123", {
        reviewerId: "admin-1",
        idVerified: true,
        bankAccountVerified: false,
        trainingCompleted: false,
        reviewStatus: "approved",
        reviewNotes: "신분증 확인 완료하여 승인 권고합니다.",
      });

      expect(createdDocs.length).toBe(1);
      expect(createdDocs[0].data.title).toBe("세컨드잡 심사 의견: 승인 권고");
      expect(createdDocs[0].data.title).not.toContain("승인 완료");
    });

    it("reviewStatus='rejected' 일 때 알림 제목은 '세컨드잡 심사 의견: 보류·거절'", async () => {
      const createdDocs: any[] = [];
      customTxMock = {
        get: vi.fn().mockResolvedValue({ exists: false }),
        set: vi.fn(),
        create: vi.fn().mockImplementation((ref: any, data: any) => {
          createdDocs.push({ ref, data });
        }),
      };

      await submitPartnerReview("partner-123", {
        reviewerId: "admin-1",
        idVerified: false,
        bankAccountVerified: false,
        trainingCompleted: false,
        reviewStatus: "rejected",
        reviewNotes: "신분증 확인 불가",
      });

      expect(createdDocs.length).toBe(1);
      expect(createdDocs[0].data.title).toBe("세컨드잡 심사 의견: 보류·거절");
    });
  });

  describe("3. 지원 접수 알림: source 에 따른 분기 (partner / partner_application vs 일반 고객)", () => {
    it("source 가 partner_application 이면 제목 '새 세컨드잡 지원', 메시지 '○○님이 세컨드잡에 지원했습니다.'", async () => {
      vi.spyOn(autoAssignMod, "autoAssignLead").mockResolvedValue({ assigned: false } as any);
      vi.spyOn(dbModule, "queueLeadAutomations").mockResolvedValue({} as any);

      vi.spyOn(dbModule, "listUsers").mockResolvedValue([
        { openId: "op-1", role: "agent" } as any,
      ]);
      const notifSpy = vi.spyOn(dbModule, "createOperatorNotification").mockResolvedValue({} as any);

      await runPostCreateEffects("consult-1", {
        name: "홍길동",
        branchId: "b-1",
        source: "partner_application",
      });

      expect(notifSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "새 세컨드잡 지원",
          message: expect.stringContaining("세컨드잡에 지원했습니다."),
        })
      );
    });

    it("source 가 일반 고객(undefined 또는 home_tour)이면 기존 '새 상담 신청', '상담을 신청했습니다.' 유지", async () => {
      vi.spyOn(autoAssignMod, "autoAssignLead").mockResolvedValue({ assigned: false } as any);
      vi.spyOn(dbModule, "queueLeadAutomations").mockResolvedValue({} as any);

      vi.spyOn(dbModule, "listUsers").mockResolvedValue([
        { openId: "op-1", role: "agent" } as any,
      ]);
      const notifSpy = vi.spyOn(dbModule, "createOperatorNotification").mockResolvedValue({} as any);

      await runPostCreateEffects("consult-2", {
        name: "김고객",
        branchId: "b-1",
      });

      expect(notifSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "새 상담 신청",
          message: expect.stringContaining("상담을 신청했습니다."),
        })
      );
    });
  });
});
