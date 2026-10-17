// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).location = dom.window.location;
(globalThis as any).localStorage = dom.window.localStorage;
(globalThis as any).addEventListener = dom.window.addEventListener.bind(dom.window);
(globalThis as any).removeEventListener = dom.window.removeEventListener.bind(dom.window);
(globalThis as any).HTMLElement = dom.window.HTMLElement;
(globalThis as any).Element = dom.window.Element;
(globalThis as any).Node = dom.window.Node;

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, within, cleanup } from "@testing-library/react";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

const screen = {
  getByRole: (role: any, options?: any) => within(document.body).getByRole(role, options),
  getByText: (text: string | RegExp) => within(document.body).getByText(text),
  queryByText: (text: string | RegExp) => within(document.body).queryByText(text),
  getAllByText: (text: string | RegExp) => within(document.body).getAllByText(text),
};

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/components/admin/NotificationBell", () => ({
  NotificationBell: () => <div data-testid="notification-bell" />,
}));
vi.mock("@/components/admin/AgentStatusBar", () => ({
  AgentStatusBar: () => <div data-testid="agent-status-bar" />,
}));
vi.mock("@/components/admin/MySessionsPanel", () => ({
  MySessionsPanel: () => null,
}));
vi.mock("@/components/admin/SystemConfigForm", () => ({
  SystemConfigForm: () => <div data-testid="system-config-form">SystemConfigForm</div>,
}));

vi.mock("../lib/trpc.js", () => ({
  trpc: {
    useUtils: () => ({
      admin: { mySessions: { invalidate: vi.fn() } },
      pricingRules: { invalidate: vi.fn() },
      partnerAdmin: { settings: { invalidate: vi.fn() } },
    }),
    featureFlags: {
      publicFlags: {
        useQuery: () => ({
          data: { isEmergency: false, flags: [] },
          isLoading: false,
        }),
      },
    },
    admin: {
      me: {
        useQuery: () => ({
          data: { role: "admin", email: "admin@coway.test" },
          isLoading: false,
        }),
      },
      listActiveSessions: { useQuery: () => ({ data: [], isLoading: false }) },
      mySessions: { useQuery: () => ({ data: [], isLoading: false }) },
      revokeSession: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    adminOps: {
      organizationUnits: { useQuery: () => ({ data: [] }) },
    },
    consultationsExport: {
      exportCsv: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    hqReportExport: {
      create: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    systemConfigs: {
      list: { useQuery: () => ({ data: [], isLoading: false }) },
      save: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      exportStaticSnapshot: {
        useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
      },
      getScaleThresholds: { useQuery: () => ({ data: undefined, isLoading: false }) },
      updateScaleThresholds: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
    },
    pricingRules: {
      get: { useQuery: () => ({ data: null, isLoading: false, refetch: vi.fn() }) },
      save: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      specialCodes: {
        list: { useQuery: () => ({ data: [], refetch: vi.fn() }) },
        create: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
        delete: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      },
    },
    leadInbox: {
      list: {
        useQuery: () => ({
          data: { items: [], agentPendingCount: 3 },
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
      claimLead: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      updateStage: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      batchReassign: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    legal: {
      get: { useQuery: () => ({ data: null, isLoading: false, refetch: vi.fn() }) },
      listVersions: { useQuery: () => ({ data: [], isLoading: false, refetch: vi.fn() }) },
      update: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    partnerAdmin: {
      settings: { useQuery: () => ({ data: null, isLoading: false, refetch: vi.fn() }) },
      saveCommission: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    intake: {
      getSensitiveRetentionDays: {
        useQuery: () => ({ data: { days: 60 }, isLoading: false }),
      },
      updateSensitiveRetentionDays: {
        useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
      },
    },
  },
}));

import { AdminSystem } from "./AdminSystem";
import { AdminInbox } from "./AdminInbox";
import { AdminPricingRules } from "./AdminPricingRules";

describe("Admin Pages Shell & Sidebar Integration (M55-A)", () => {
  it("AdminSystem 렌더 시 AdminShell 및 사이드바 내비게이션(AdminNavAccordion)이 정상 렌더된다", () => {
    render(<AdminSystem />);
    expect(screen.getAllByText(/우리집 운영센터/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("시스템 운영 설정")).toBeDefined();
    expect(screen.getAllByText("시스템 설정").length).toBeGreaterThanOrEqual(1);
  });

  it("AdminInbox 렌더 시 AdminShell, 내비게이션 및 상태 탭(대리접수 대기 배지)이 렌더된다", () => {
    render(<AdminInbox />);
    expect(screen.getAllByText(/우리집 운영센터/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/상담원 인박스/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/대리접수 대기/)).toBeDefined();
    expect(screen.getByText("3")).toBeDefined(); // agentPendingCount badge
  });

  it("AdminPricingRules 렌더 시 AdminShell 및 사이드바 내비게이션이 렌더된다", () => {
    render(<AdminPricingRules />);
    expect(screen.getAllByText(/우리집 운영센터/).length).toBeGreaterThanOrEqual(1);
  });

  it("AdminShell을 포함한 관리자 페이지에 PiiWatermark가 렌더되어 열람자 정보가 표시된다", () => {
    render(<AdminSystem />);
    const watermarkEl = document.querySelector('[data-testid="pii-watermark"]');
    expect(watermarkEl).toBeDefined();
    expect(watermarkEl?.textContent).toContain("admin");
  });
});
