// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { AdminUserPurgeRow } from "./AdminUserPurgeRow";
import type { PublicUser } from "@/../../server/db/admin.users";

vi.mock("@/components/admin/MfaRecoveryPanel", () => ({
  MfaRecoveryPanel: () => <div data-testid="mfa-recovery" />,
}));

describe("AdminUserPurgeRow (FX-Q3)", () => {
  afterEach(() => {
    cleanup();
  });

  const baseProps = {
    currentUserRole: "president",
    currentUserId: "pres_openid",
    currentUserBranchId: "b_gangnam",
    isPending: false,
    onUpdateName: vi.fn(),
    onSetRole: vi.fn(),
    onRequestConfirm: vi.fn(),
    onOpenPurge: vi.fn(),
    onOpenMerge: vi.fn(),
    onRefresh: vi.fn(),
  };

  it("isPurged true, role resigned: 개인정보 파기됨 보임, 삭제 버튼 없음", () => {
    const user: PublicUser = {
      id: "user_purged",
      openId: "openid_purged",
      name: "***",
      email: null,
      role: "resigned",
      createdAt: new Date(),
      mfaEnabled: false,
      isPurged: true,
    };

    render(<AdminUserPurgeRow {...baseProps} user={user} />);

    expect(screen.getByText("개인정보 파기됨")).toBeDefined();
    expect(screen.queryByRole("button", { name: /삭제/ })).toBeNull();
  });

  it("isPurged false, role resigned: 개인정보 파기됨 없음, 삭제 버튼 있음", () => {
    const user: PublicUser = {
      id: "user_not_purged",
      openId: "openid_not_purged",
      name: "퇴사자",
      email: "resigned@coway.test",
      role: "resigned",
      createdAt: new Date(),
      mfaEnabled: false,
      isPurged: false,
    };

    render(<AdminUserPurgeRow {...baseProps} user={user} />);

    expect(screen.queryByText("개인정보 파기됨")).toBeNull();
    expect(screen.getByRole("button", { name: /삭제/ })).toBeDefined();
  });
});
