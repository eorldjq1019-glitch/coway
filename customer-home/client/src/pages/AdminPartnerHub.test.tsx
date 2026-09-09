import React from "react";
(globalThis as any).React = React;
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi, beforeEach } from "vitest";

let adminShellMountCount = 0;

vi.mock("./AdminShell", () => ({
  default: ({ children, title }: any) => {
    adminShellMountCount++;
    return <div data-testid="admin-shell" data-title={title}>{children}</div>;
  },
}));

vi.mock("./AdminAuth", () => ({
  AdminProtected: ({ children }: any) => <div data-testid="admin-protected">{children}</div>,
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

vi.mock("@/components/admin/PartnerLeaderboard", () => ({
  PartnerLeaderboard: () => <div data-testid="leaderboard">Leaderboard</div>,
}));

vi.mock("./adminPartner/CampaignCreateSection", () => ({
  CampaignCreateSection: () => <div>Campaign Create</div>,
}));

vi.mock("./adminPartner/CampaignFunnelSection", () => ({
  CampaignFunnelSection: () => <div>Campaign Funnel</div>,
}));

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
          data: { isEmergency: false, flags: [] },
          isLoading: false,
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
import { AdminPartnerContentContent, AdminPartnerContentPage } from "./AdminPartnerContent";
import { AdminPartnerFrontendContent, AdminPartnerFrontendPage } from "./AdminPartnerFrontend";
import { AdminPartnerCampaignsContent, AdminPartnerCampaignsPage } from "./AdminPartnerCampaigns";
import { AdminPartnerMessagesContent, AdminPartnerMessagesPage } from "./AdminPartnerMessages";
import { AdminPartnerAnalyticsContent, AdminPartnerAnalyticsPage } from "./AdminPartnerAnalytics";
import { AdminPartnerSiteSettingsContent, AdminPartnerSiteSettingsPage } from "./AdminPartnerSiteSettings";

describe("AdminPartnerHub Shell Mount Test", () => {
  beforeEach(() => {
    adminShellMountCount = 0;
  });

  it("1. AdminPartnerHub 렌더 시 AdminShell이 정확히 1회만 마운트된다 (이중 렌더 없음)", () => {
    const html = renderToString(<AdminPartnerHub />);
    expect(adminShellMountCount).toBe(1);
    const matches = html.match(/data-testid="admin-shell"/g) || [];
    expect(matches.length).toBe(1);
  });

  it("2. 6개 파트너 Content 컴포넌트는 단독 렌더 시 AdminShell을 0회 렌더한다", () => {
    adminShellMountCount = 0;
    renderToString(<AdminPartnerContentContent />);
    renderToString(<AdminPartnerFrontendContent />);
    renderToString(<AdminPartnerCampaignsContent />);
    renderToString(<AdminPartnerMessagesContent />);
    renderToString(<AdminPartnerAnalyticsContent />);
    renderToString(<AdminPartnerSiteSettingsContent />);
    expect(adminShellMountCount).toBe(0);
  });

  it("3. 6개 파트너 Page 컴포넌트는 독립 라우트용으로 AdminShell을 각 1회 렌더한다", () => {
    adminShellMountCount = 0;
    renderToString(<AdminPartnerContentPage />);
    expect(adminShellMountCount).toBe(1);
    renderToString(<AdminPartnerFrontendPage />);
    expect(adminShellMountCount).toBe(2);
    renderToString(<AdminPartnerCampaignsPage />);
    expect(adminShellMountCount).toBe(3);
    renderToString(<AdminPartnerMessagesPage />);
    expect(adminShellMountCount).toBe(4);
    renderToString(<AdminPartnerAnalyticsPage />);
    expect(adminShellMountCount).toBe(5);
    renderToString(<AdminPartnerSiteSettingsPage />);
    expect(adminShellMountCount).toBe(6);
  });
});
