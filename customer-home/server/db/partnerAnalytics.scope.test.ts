import { describe, it, expect, vi, beforeEach } from "vitest";
import { getPartnerAnalytics, getPartnerAdvancedAnalytics } from "./partnerAnalytics.js";
import { clearMemo } from "./readMemo.js";

const mockTrackingDocs = [
  { eventType: "page_view", utmSource: "naver", referralCode: "REF-A" },
  { eventType: "page_view", utmSource: "google", referralCode: "REF-B" },
  { eventType: "cta_click", utmSource: "naver", referralCode: "REF-A" },
  { eventType: "form_started", utmSource: "naver", referralCode: "REF-A" },
  { eventType: "form_submitted", utmSource: "naver", referralCode: "REF-A" },
];

const mockConsultationDocs = [
  { id: "c1", branchId: "branchA", inboundChannel: "partner_recruiting", partnerApprovalStatus: "approved", referralCode: "REF-A", status: "closed", utmCampaign: "camp1", preferredContactMethod: "전화" },
  { id: "c2", branchId: "branchA", inboundChannel: "partner_recruiting", partnerApprovalStatus: "approved", referralCode: "REF-A", status: "new", utmCampaign: "camp1", preferredContactMethod: "카카오톡" },
  { id: "c3", branchId: "branchB", inboundChannel: "partner_recruiting", partnerApprovalStatus: "approved", referralCode: "REF-B", status: "closed", utmCampaign: "camp2", preferredContactMethod: "전화" },
  { id: "c4", branchId: "branchB", inboundChannel: "partner_recruiting", partnerApprovalStatus: "pending", referralCode: "REF-B", status: "new", utmCampaign: "camp2", preferredContactMethod: "문자" },
];

const mockUsageDocs = [
  { referralCode: "REF-A" },
  { referralCode: "REF-B" },
];

const mockReferralCodes = [
  { id: "REF-A", code: "REF-A", branchId: "branchA", enabled: true },
  { id: "REF-B", code: "REF-B", branchId: "branchB", enabled: true },
];

const mockCampaigns = [
  { id: "camp-1", name: "캠페인 1", slug: "camp-1", utmCampaign: "camp1", spendKrw: 100000, enabled: true },
  { id: "camp-2", name: "캠페인 2", slug: "camp-2", utmCampaign: "camp2", spendKrw: 200000, enabled: true },
];

vi.mock("../_core/firestore.js", () => {
  const makeDoc = (data: any, id?: string) => ({
    id: id || data.id || "doc-id",
    data: () => data,
  });

  return {
    firestore: {
      collection: (name: string) => ({
        where: (field: string, op: string, val: any) => ({
          orderBy: () => ({
            limit: () => ({
              get: async () => {
                if (name === "trackingEvents") return { docs: mockTrackingDocs.map((d, i) => makeDoc(d, `t${i}`)) };
                if (name === "consultationRequests") return { docs: mockConsultationDocs.map((d) => makeDoc(d, d.id)) };
                if (name === "referralUsages") return { docs: mockUsageDocs.map((d, i) => makeDoc(d, `u${i}`)) };
                return { docs: [] };
              },
            }),
          }),
          where: () => ({
            limit: () => ({
              get: async () => ({ docs: [] }),
            }),
          }),
          limit: (n: number) => ({
            get: async () => {
              if (name === "referralCodes" && op === "in") {
                const filtered = mockReferralCodes.filter((c) => val.includes(c.branchId));
                return { docs: filtered.map((d) => makeDoc(d, d.id)) };
              }
              return { docs: [] };
            },
          }),
        }),
        limit: (n: number) => ({
          get: async () => {
            if (name === "campaigns") return { docs: mockCampaigns.map((d) => makeDoc(d, d.id)) };
            if (name === "referralCodes") return { docs: mockReferralCodes.map((d) => makeDoc(d, d.id)) };
            return { docs: [] };
          },
        }),
        doc: (id: string) => ({
          get: async () => ({ exists: false, data: () => null }),
        }),
      }),
    },
  };
});

describe("partnerAnalytics.scope - 지점 격리 스코프 검증", () => {
  beforeEach(() => {
    clearMemo();
  });

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  it("(a) 지점 A 팀장: 지점 B 상담·코드가 결과에 0건, 방문 수 null", async () => {
    const res = await getPartnerAnalytics(since, ["branchA"]);
    expect(res.visits).toBeNull();
    expect(res.ctaClicks).toBeNull();
    expect(res.formStarts).toBeNull();
    expect(res.kakaoClicks).toBeNull();
    expect(res.funnelStats.visitors).toBeNull();
    expect(res.funnelStats.conversionRates.appliedFromVisitors).toBeNull();

    expect(res.consultations).toBe(2);
    expect(res.submitted).toBe(2);
    expect(res.funnelStats.applied).toBe(2);
    expect(res.funnelStats.approved).toBe(2);
    expect(res.funnelStats.active).toBe(1);

    expect(res.referralLeads).toHaveLength(1);
    expect(res.referralLeads[0].code).toBe("REF-A");
    expect(res.referralLeads[0].count).toBe(2);

    const adv = await getPartnerAdvancedAnalytics(["branchA"]);
    expect(adv.funnels).toBeNull();
    expect(adv.channelsBySource).toBeNull();

    const camp1 = adv.campaigns.find((c) => c.id === "camp-1");
    expect(camp1?.leads).toBe(2);
    // 승인 전환 = partnerApprovalStatus approved (PL-SJ2-1) — camp1 승인 2건
    expect(camp1?.completed).toBe(2);

    const camp2 = adv.campaigns.find((c) => c.id === "camp-2");
    expect(camp2?.leads).toBe(0);
    expect(camp2?.completed).toBe(0);
  });

  it("(b) 대표: 지금과 같은 결과(전 지점 합산, 방문 수 정상)", async () => {
    const res = await getPartnerAnalytics(since, undefined);
    expect(res.visits).toBe(2);
    expect(res.ctaClicks).toBe(1);
    expect(res.formStarts).toBe(1);
    expect(res.submitted).toBe(1);
    expect(res.funnelStats.visitors).toBe(2);
    expect(res.funnelStats.applied).toBe(4);
    expect(res.funnelStats.approved).toBe(3);
    expect(res.funnelStats.active).toBe(2);

    expect(res.referralLeads).toHaveLength(2);
    expect(res.referralLeads.map((r) => r.code).sort()).toEqual(["REF-A", "REF-B"]);

    const adv = await getPartnerAdvancedAnalytics(undefined);
    expect(adv.funnels).not.toBeNull();
    expect(adv.funnels!.length).toBeGreaterThan(0);
    expect(adv.channelsBySource).not.toBeNull();
    expect(adv.channelsBySource!.length).toBeGreaterThan(0);

    const camp1 = adv.campaigns.find((c) => c.id === "camp-1");
    expect(camp1?.leads).toBe(2);
    // 승인 전환 = partnerApprovalStatus approved (PL-SJ2-1) — camp1 승인 2건
    expect(camp1?.completed).toBe(2);

    const camp2 = adv.campaigns.find((c) => c.id === "camp-2");
    expect(camp2?.leads).toBe(2);
    expect(camp2?.completed).toBe(1);
  });

  it("(c) 지점 없는 팀장(branchId 없음): 빈 결과·방문 null(전체 노출 금지)", async () => {
    const res = await getPartnerAnalytics(since, []);
    expect(res.visits).toBeNull();
    expect(res.ctaClicks).toBeNull();
    expect(res.formStarts).toBeNull();
    expect(res.submitted).toBe(0);
    expect(res.consultations).toBe(0);
    expect(res.referralLeads).toEqual([]);
    expect(res.funnelStats.visitors).toBeNull();
    expect(res.funnelStats.applied).toBe(0);
    expect(res.funnelStats.approved).toBe(0);
    expect(res.funnelStats.active).toBe(0);
    expect(res.funnelStats.conversionRates.appliedFromVisitors).toBeNull();

    const adv = await getPartnerAdvancedAnalytics([]);
    expect(adv.statuses).toEqual([]);
    expect(adv.channels).toEqual([]);
    expect(adv.campaigns).toEqual([]);
    expect(adv.funnels).toBeNull();
    expect(adv.channelsBySource).toBeNull();
  });
});
