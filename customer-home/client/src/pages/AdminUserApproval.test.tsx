// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import AdminUserApproval from "./AdminUserApproval";

const mockUsers = [
  {
    id: "user_doc_alpha",
    openId: "shared_openid_123",
    name: "중복사용자A",
    email: "userA@coway.test",
    role: "pending",
    createdAt: new Date(),
    mfaEnabled: false,
  },
  {
    id: "user_doc_beta",
    openId: "shared_openid_123",
    name: "중복사용자B",
    email: "userB@coway.test",
    role: "pending",
    createdAt: new Date(),
    mfaEnabled: false,
  },
];

vi.mock("./AdminShell", () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="admin-shell">{children}</div>
  ),
}));

vi.mock("@/components/admin/MfaRecoveryPanel", () => ({
  MfaRecoveryPanel: () => <div data-testid="mfa-recovery" />,
}));

vi.mock("@/components/admin/AdminUserPurgeRow", () => ({
  AdminUserPurgeRow: ({ user }: any) => (
    <div data-testid="user-row">
      {user?.name} ({user?.id})
    </div>
  ),
}));

vi.mock("@/components/admin/AdminUserBranchPicker", () => ({
  AdminUserBranchPicker: () => <div data-testid="branch-picker" />,
}));

vi.mock("@/components/admin/AdminUserPurgeModal", () => ({
  AdminUserPurgeModal: () => null,
}));

vi.mock("@/components/admin/AdminUserPurgeMergeModal", () => ({
  AdminUserPurgeMergeModal: () => null,
}));

vi.mock("@/components/admin/AdminUserPurgeConfirmModal", () => ({
  AdminUserPurgeConfirmModal: () => null,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      admin: {
        listUsers: { invalidate: vi.fn() },
        me: { invalidate: vi.fn() },
      },
    }),
    admin: {
      me: {
        useQuery: () => ({
          data: { role: "president", openId: "pres_openid" },
          isLoading: false,
        }),
      },
      listUsers: {
        useQuery: () => ({
          data: mockUsers,
          isLoading: false,
        }),
      },
      setUserRole: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      updateUserName: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    adminOps: {
      organizationUnits: {
        useQuery: () => ({
          data: [],
          isLoading: false,
        }),
      },
    },
  },
}));

describe("AdminUserApproval React Key Parity (Q8)", () => {
  afterEach(() => {
    cleanup();
  });

  it("동일 openId를 가진 사용자 2명을 렌더링해도 콘솔에 same key 경고가 발생하지 않는다", () => {
    const errorSpy = vi.spyOn(console, "error");

    render(<AdminUserApproval />);

    const sameKeyErrors = errorSpy.mock.calls.filter((call) =>
      call.some((arg) => typeof arg === "string" && arg.includes("same key"))
    );

    expect(sameKeyErrors).toHaveLength(0);
    expect(screen.getByText(/중복사용자A/)).toBeDefined();
    expect(screen.getByText(/중복사용자B/)).toBeDefined();

    errorSpy.mockRestore();
  });
});
