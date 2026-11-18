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
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";

let mockMeData: { role?: string; onboardingDone?: boolean; branchName?: string | null } | undefined = undefined;
let mockIsLoading = true;
const navPropsSpy = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    admin: {
      me: {
        useQuery: () => ({
          data: mockMeData,
          isLoading: mockIsLoading,
        }),
      },
    },
    useUtils: () => ({
      invalidate: vi.fn(),
    }),
  },
}));

vi.mock("@/lib/firebase", () => ({
  firebaseAuth: { signOut: vi.fn() },
}));

vi.mock("@/lib/adminIdle", () => ({
  useAdminIdle: () => ({ isIdle: false, resetIdle: vi.fn() }),
}));

vi.mock("@/components/admin/AdminNavAccordion", () => ({
  AdminNavAccordion: (props: any) => {
    navPropsSpy(props);
    return <nav data-testid="admin-nav-accordion" data-user-role={props.userRole} />;
  },
}));

vi.mock("@/components/admin/AdminBranchSelector", () => ({
  AdminBranchSelector: (props: any) => <div data-testid="branch-selector" data-user-role={props.userRole} data-branch-name={props.userBranchName ?? ""} />,
}));

vi.mock("@/components/admin/AgentStatusBar", () => ({
  AgentStatusBar: () => null,
}));

vi.mock("@/components/admin/MySessionsPanel", () => ({
  MySessionsPanel: () => null,
}));

vi.mock("@/components/admin/NotificationBell", () => ({
  NotificationBell: () => null,
}));

vi.mock("@/components/admin/OnboardingChecklist", () => ({
  OnboardingChecklist: () => null,
}));

vi.mock("@/components/admin/PiiWatermark", () => ({
  PiiWatermark: () => null,
}));

vi.mock("@/components/admin/AdminHelpButton", () => ({
  AdminHelpButton: () => null,
}));

vi.mock("@/components/admin/AdminIdleBanner", () => ({
  AdminIdleBanner: () => null,
}));

import AdminShell from "./AdminShell";

describe("AdminShell roleLabel & userRole (SHL1)", () => {
  beforeEach(() => {
    navPropsSpy.mockClear();
    mockMeData = undefined;
    mockIsLoading = true;
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = "";
  });

  it("me 로딩 중 → '(확인 중)' 이고 '(상담원)' 없음, 내비에 넘기는 역할은 agent", () => {
    mockMeData = undefined;
    mockIsLoading = true;

    render(
      <AdminShell title="테스트 화면">
        <div>본문 내용</div>
      </AdminShell>
    );

    expect(document.body.textContent).toContain("우리집 운영센터 (확인 중)");
    expect(document.body.textContent).not.toContain("(상담원)");

    const nav = document.querySelector('[data-testid="admin-nav-accordion"]');
    expect(nav?.getAttribute("data-user-role")).toBe("agent");
    expect(navPropsSpy).toHaveBeenCalledWith(expect.objectContaining({ userRole: "agent" }));
  });

  it("president → '(사장님)'", () => {
    mockMeData = { role: "president" };
    mockIsLoading = false;

    render(
      <AdminShell title="대표 화면">
        <div>본문 내용</div>
      </AdminShell>
    );

    expect(document.body.textContent).toContain("우리집 운영센터 (사장님)");
    const nav = document.querySelector('[data-testid="admin-nav-accordion"]');
    expect(nav?.getAttribute("data-user-role")).toBe("president");
  });

  it("agent → '(상담원)'", () => {
    mockMeData = { role: "agent" };
    mockIsLoading = false;

    render(
      <AdminShell title="상담원 화면">
        <div>본문 내용</div>
      </AdminShell>
    );

    expect(document.body.textContent).toContain("우리집 운영센터 (상담원)");
    const nav = document.querySelector('[data-testid="admin-nav-accordion"]');
    expect(nav?.getAttribute("data-user-role")).toBe("agent");
  });

  it("BN1: me 의 branchName 을 지점 배지에 넘긴다", () => {
    mockMeData = { role: "manager", branchName: "강남지점" };
    mockIsLoading = false;

    render(
      <AdminShell title="매니저 화면">
        <div>본문</div>
      </AdminShell>
    );

    expect(document.querySelector('[data-testid="branch-selector"]')?.getAttribute("data-branch-name")).toBe("강남지점");
  });
});
