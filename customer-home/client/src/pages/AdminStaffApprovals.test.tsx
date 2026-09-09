import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { AdminStaffApprovals } from "./AdminStaffApprovals";
import { AdminNavAccordion } from "@/components/admin/AdminNavAccordion";

vi.mock("wouter", () => ({
  Redirect: ({ to }: { to: string }) => <div data-redirect={to}>Redirecting to {to}...</div>,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      admin: { listUsers: { invalidate: vi.fn() } },
    }),
    admin: {
      me: {
        useQuery: () => ({ data: { role: "president", email: "admin@coway.test" }, isLoading: false }),
      },
      listUsers: {
        useQuery: () => ({ data: [], isLoading: false }),
      },
    },
    securityMfa: {
      disable: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    featureFlags: {
      publicFlags: {
        useQuery: () => ({ data: { isEmergency: false, flags: [] }, isLoading: false }),
      },
    },
  },
}));

describe("AdminStaffApprovals & AdminNavAccordion Routing (CL-N2)", () => {
  it("AdminStaffApprovals 렌더 시 /admin/approvals 로의 리다이렉트가 렌더링된다", () => {
    const html = renderToString(<AdminStaffApprovals />);
    expect(html).toContain("data-redirect=\"/admin/approvals\"");
  });

  it("AdminNavAccordion에서 president 역할에게 '직원 권한·OTP 관리' 항목이 표시된다", () => {
    const onNavigate = vi.fn();
    const htmlPresident = renderToString(
      <AdminNavAccordion currentPath="/admin/approvals" userRole="president" onNavigate={onNavigate} />
    );
    expect(htmlPresident).toContain("직원 권한·OTP 관리");
  });

  it("AdminNavAccordion에서 manager 및 agent 역할에게는 '직원 권한·OTP 관리' 항목이 숨겨진다", () => {
    const onNavigate = vi.fn();
    const htmlManager = renderToString(
      <AdminNavAccordion currentPath="/admin/approvals" userRole="manager" onNavigate={onNavigate} />
    );
    expect(htmlManager).not.toContain("직원 권한·OTP 관리");

    const htmlAgent = renderToString(
      <AdminNavAccordion currentPath="/admin/inbox" userRole="agent" onNavigate={onNavigate} />
    );
    expect(htmlAgent).not.toContain("직원 권한·OTP 관리");
  });
});