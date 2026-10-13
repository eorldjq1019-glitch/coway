import { describe, expect, it, vi, beforeEach } from "vitest";
import { firestore } from "./_core/firestore";
import { getPartnerAnalytics } from "./db/partnerAnalytics";
import { clearMemo } from "./db/readMemo.js";

describe("파트너스 리크루팅 퍼널 집계 정합성 테스트 (D2/R19)", () => {
  beforeEach(() => {
    clearMemo();
    vi.restoreAllMocks();
  });

  it("퍼널 집계 쿼리가 실제 데이터를 기반으로 단계별 수치를 정확히 계산해야 한다", async () => {
    const mockEventsDocs = [
      ...Array(100).fill({ data: () => ({ eventType: "page_view" }) }),
      ...Array(25).fill({ data: () => ({ eventType: "cta_click" }) }),
      ...Array(15).fill({ data: () => ({ eventType: "form_started" }) }),
    ];

    const mockConsultationsDocs = [
      // 5개 파트너스 지원 (승인 3개, 대기 2개)
      { data: () => ({ inboundChannel: "partner_recruiting", partnerApprovalStatus: "approved", referralCode: "CW0001" }) },
      { data: () => ({ inboundChannel: "partner_recruiting", partnerApprovalStatus: "approved", referralCode: "CW0002" }) },
      { data: () => ({ inboundChannel: "partner_recruiting", partnerApprovalStatus: "approved", referralCode: "CW0003" }) },
      { data: () => ({ inboundChannel: "partner_recruiting", partnerApprovalStatus: "pending" }) },
      { data: () => ({ inboundChannel: "partner_recruiting", partnerApprovalStatus: "pending" }) },
      // 10개 일반 고객 상담 (파트너스 지원 아님)
      ...Array(10).fill({ data: () => ({ inboundChannel: "phone_inbound" }) }),
    ];

    const mockUsagesDocs = [
      { data: () => ({ referralCode: "CW0001" }) },
      { data: () => ({ referralCode: "CW0001" }) },
      { data: () => ({ referralCode: "CW0002" }) },
    ];

    vi.spyOn(firestore, "collection").mockImplementation((collectionName: string) => {
      const queryObj = {
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        get: vi.fn().mockImplementation(async () => {
          if (collectionName === "trackingEvents") {
            return { docs: mockEventsDocs, size: mockEventsDocs.length };
          }
          if (collectionName === "consultationRequests") {
            return { docs: mockConsultationsDocs, size: mockConsultationsDocs.length };
          }
          if (collectionName === "referralUsages") {
            return { docs: mockUsagesDocs, size: mockUsagesDocs.length };
          }
          return { docs: [], size: 0 };
        }),
      };
      return queryObj as any;
    });

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const result = await getPartnerAnalytics(thirtyDaysAgo);

    expect(result.funnelStats).toBeDefined();
    expect(result.funnelStats.visitors).toBe(100);
    expect(result.funnelStats.applied).toBe(5);
    expect(result.funnelStats.approved).toBe(3);
    expect(result.funnelStats.active).toBe(2); // CW0001, CW0002 2명

    // 단계별 카운트 역전 방지 검증: visitors >= applied >= approved >= active
    expect(result.funnelStats.visitors).toBeGreaterThanOrEqual(result.funnelStats.applied);
    expect(result.funnelStats.applied).toBeGreaterThanOrEqual(result.funnelStats.approved);
    expect(result.funnelStats.approved).toBeGreaterThanOrEqual(result.funnelStats.active);

    // 전환율 산식 검증
    expect(result.funnelStats.conversionRates.appliedFromVisitors).toBe(5); // (5 / 100) * 100 = 5.0%
    expect(result.funnelStats.conversionRates.approvedFromApplied).toBe(60); // (3 / 5) * 100 = 60.0%
    expect(result.funnelStats.conversionRates.activeFromApproved).toBe(66.7); // (2 / 3) * 100 = 66.7%
  });
});
