import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { AdminStaffApprovals } from "./AdminStaffApprovals";
import { AdminNavAccordion } from "@/components/admin/AdminNavAccordion";

vi.mock("./AdminShell", () => ({
  default: ({ children, title }: any) => (
    <div className="admin-shell-mock">
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

let mockMeData: any = { role: "manager", openId: "mgr_123" };
let mockUsersData: any = [
  { openId: "super_1", email: "admin@coway.test", name: "최고관리자", role: "super_admin" },
  { openId: "mgr_123", email: "mgr@coway.test", name: "김매니저", role: "manager" },
  { openId: "agent_1", email: "agent@coway.test", name: "이상담", role: "agent" },
];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      admin: { listUsers: { invalidate: vi.fn() } },
    }),
    admin: {
      me: {
        useQuery: () => ({
          data: mockMeData,
          isLoading: false,
        }),
      },
      listUsers: {
        useQuery: () => ({
          data: mockUsersData,
          isLoading: false,
        }),
      },
    },
    securityMfa: {
      disable: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
    },
  },
}));

describe("AdminStaffApprovals & AdminNavAccordion Routing (M52B)", () => {
  it("manager 역할로 AdminStaffApprovals 렌더 시 패널(배너/테이블)이 정상 존재한다", () => {
    mockMeData = { role: "manager", openId: "mgr_123" };
    const html = renderToString(<AdminStaffApprovals />);
    expect(html).toContain("직원 승인 및 MFA 복구 관리");
    expect(html).toContain("직원 목록 및 MFA 상태");
    expect(html).toContain("최고관리자");
    expect(html).toContain("김매니저");
    // super_admin이 1명이므로 상단 배너 표시
    expect(html).toContain("mfa.recoverySingleAdminWarning");
    // manager는 reset 버튼이 보이지 않음
    expect(html).not.toContain("mfa.recoveryResetBtn");
  });

  it("super_admin 역할로 렌더 시 타인 대상 MFA 초기화 버튼이 렌더링된다", () => {
    mockMeData = { role: "super_admin", openId: "super_1" };
    const html = renderToString(<AdminStaffApprovals />);
    expect(html).toContain("mfa.recoveryResetBtn");
  });

  it("AdminNavAccordion에서 manager 이상 역할에게 '직원 권한·MFA' 항목이 표시된다", () => {
    const onNavigate = vi.fn();
    const htmlManager = renderToString(
      <AdminNavAccordion currentPath="/admin/staff-approvals" userRole="manager" onNavigate={onNavigate} />
    );
    expect(htmlManager).toContain("직원 권한·MFA");

    const htmlPresident = renderToString(
      <AdminNavAccordion currentPath="/admin/staff-approvals" userRole="president" onNavigate={onNavigate} />
    );
    expect(htmlPresident).toContain("직원 권한·MFA");
  });

  it("AdminNavAccordion에서 agent 역할에게는 '직원 권한·MFA' 항목이 숨겨진다", () => {
    const onNavigate = vi.fn();
    const htmlAgent = renderToString(
      <AdminNavAccordion currentPath="/admin/inbox" userRole="agent" onNavigate={onNavigate} />
    );
    expect(htmlAgent).not.toContain("직원 권한·MFA");
  });
});
