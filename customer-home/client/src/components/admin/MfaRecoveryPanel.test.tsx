import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { MfaRecoveryPanel } from "./MfaRecoveryPanel";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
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

describe("MfaRecoveryPanel Component (M52)", () => {
  const targetUser = {
    openId: "target_mgr_01",
    name: "박매니저",
    email: "manager@coway.test",
    role: "manager",
  };

  it("manager 역할에게는 MFA 초기화 버튼이 렌더링되지 않는다", () => {
    const html = renderToString(
      <MfaRecoveryPanel
        currentUserRole="manager"
        currentUserId="my_open_id"
        targetUser={targetUser}
      />
    );
    expect(html).not.toContain("mfa.recoveryResetBtn");
    expect(html).not.toContain("MFA 초기화");
  });

  it("super_admin이 1명일 때 상단 경고 배너가 렌더링된다", () => {
    const singleSuperAdminList = [
      { openId: "admin_01", role: "super_admin" },
      { openId: "mgr_01", role: "manager" },
    ];
    const html = renderToString(
      <MfaRecoveryPanel
        currentUserRole="super_admin"
        currentUserId="admin_01"
        users={singleSuperAdminList}
      />
    );
    expect(html).toContain("mfa.recoverySingleAdminWarning");
  });

  it("super_admin이 2명 이상일 때 경고 배너가 표시되지 않는다", () => {
    const dualSuperAdminList = [
      { openId: "admin_01", role: "super_admin" },
      { openId: "admin_02", role: "super_admin" },
    ];
    const html = renderToString(
      <MfaRecoveryPanel
        currentUserRole="super_admin"
        currentUserId="admin_01"
        users={dualSuperAdminList}
      />
    );
    expect(html).not.toContain("mfa.recoverySingleAdminWarning");
  });

  it("super_admin 역할에게는 다른 관리자 대상 MFA 초기화 버튼이 렌더링된다", () => {
    const html = renderToString(
      <MfaRecoveryPanel
        currentUserRole="super_admin"
        currentUserId="super_admin_me"
        targetUser={targetUser}
      />
    );
    expect(html).toContain("mfa.recoveryResetBtn");
  });
});
