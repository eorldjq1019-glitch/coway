import React from "react";
(globalThis as any).React = React;
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./AdminShell", () => ({
  default: ({ children, title }: any) => {
    return <div data-testid="admin-shell" data-title={title}>{children}</div>;
  },
}));

vi.mock("./AdminAuth", () => ({
  AdminProtected: ({ children }: any) => {
    return <div data-testid="admin-protected">{children}</div>;
  },
}));

vi.mock("@/components/admin/AdminPartnerHeroSection", () => ({
  AdminPartnerHeroSection: () => <div data-testid="hero-section">Hero Section</div>,
}));

vi.mock("@/components/admin/AdminPartnerCareerSection", () => ({
  AdminPartnerCareerSection: () => <div data-testid="career-section">Career Section</div>,
}));

vi.mock("@/components/admin/LinkQrGenerator", () => ({
  LinkQrGenerator: () => <div data-testid="qr-gen">QR Generator</div>,
}));

vi.mock("@/components/admin/PromoLinkGenerator", () => ({
  PromoLinkGenerator: () => <div data-testid="promo-link-generator">Promo Link Generator</div>,
  default: () => <div data-testid="promo-link-generator">Promo Link Generator</div>,
}));

vi.mock("@/components/admin/PartnerLeaderboard", () => ({
  PartnerLeaderboard: () => <div data-testid="leaderboard">Leaderboard</div>,
}));

vi.mock("./adminPartner/CampaignCreateSection", () => ({
  CampaignCreateSection: () => <div>Campaign Create</div>,
}));

vi.mock("./adminPartner/CampaignFunnelSection", () => ({
  CampaignFunnelSection: () => <div>Campaign Funnel</div>,
}));

let mockMeData: any = { role: "agent", menuGrants: { partnerHub: true } };

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      partnerAdmin: {
        analytics: { invalidate: vi.fn() },
        notifications: { invalidate: vi.fn() },
        content: { invalidate: vi.fn() },
        campaigns: { invalidate: vi.fn() },
        templates: { invalidate: vi.fn() },
        messageQueue: { invalidate: vi.fn() },
        settings: { invalidate: vi.fn() },
      },
    }),
    featureFlags: {
      publicFlags: {
        useQuery: () => ({
          data: { isEmergency: false, flags: [{ key: "partner_recruiting_sms_send", enabled: true }] },
          isLoading: false,
        }),
      },
    },
    partnerCampaign: {
      leaderboard: {
        useQuery: () => ({ data: null, isLoading: false }),
      },
    },
    admin: {
      me: {
        useQuery: () => ({
          data: mockMeData,
          isLoading: false,
          isError: false,
        }),
      },
    },
    partnerAdmin: {
      analytics: { useQuery: () => ({ data: { visits: 100, submitted: 10, referralLeads: [] }, isLoading: false, isError: false, refetch: vi.fn() }) },
      notifications: { useQuery: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }) },
      readNotification: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      content: { useQuery: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }) },
      upsertContent: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      campaigns: { useQuery: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }) },
      advancedAnalytics: { useQuery: () => ({ data: { campaigns: [], funnels: [] }, isLoading: false, isError: false, refetch: vi.fn() }) },
      leads: { useQuery: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }) },
      templates: { useQuery: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }) },
      messageQueue: { useQuery: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }) },
      upsertTemplate: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      updateMessageJob: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      settings: { useQuery: () => ({ data: null, isLoading: false, isError: false, refetch: vi.fn() }) },
      updateSettings: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
  },
}));

import AdminPartnerHub from "./AdminPartnerHub";

describe("AdminPartnerHub.rp4 (PL-RP4 1. 메뉴 켠 상담원 탭 노출 검증)", () => {
  beforeEach(() => {
    mockMeData = { role: "agent", menuGrants: { partnerHub: true } };
  });

  it("1. agent + partnerHub 켬 -> 운영 분석·콘텐츠 스튜디오·추천 캠페인 보임 / 발송 준비 목록·세컨드잡 홈 화면·사이트 설정 안 보임", () => {
    mockMeData = { role: "agent", menuGrants: { partnerHub: true } };
    const html = renderToString(<AdminPartnerHub />);

    expect(html).toContain("운영 분석");
    expect(html).toContain("콘텐츠 스튜디오");
    expect(html).toContain("추천 캠페인");

    expect(html).not.toContain("발송 준비 목록");
    expect(html).not.toContain("세컨드잡 홈 화면");
    expect(html).not.toContain("사이트 설정");
  });

  it("2. manager -> 발송 준비 목록 보임(SMS 플래그 켬)", () => {
    mockMeData = { role: "manager", menuGrants: { partnerHub: true } };
    const html = renderToString(<AdminPartnerHub />);

    expect(html).toContain("운영 분석");
    expect(html).toContain("콘텐츠 스튜디오");
    expect(html).toContain("추천 캠페인");
    expect(html).toContain("발송 준비 목록");

    expect(html).not.toContain("세컨드잡 홈 화면");
    expect(html).not.toContain("사이트 설정");
  });
});
