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

let mockMe: any = { role: "president", openId: "pres_openid", branchId: "b_gangnam" };
let currentUsersList: any = mockUsers;

vi.mock("./AdminShell", () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="admin-shell">{children}</div>
  ),
}));

vi.mock("@/components/admin/MfaRecoveryPanel", () => ({
  MfaRecoveryPanel: () => <div data-testid="mfa-recovery" />,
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
          data: mockMe,
          isLoading: false,
        }),
      },
      listUsers: {
        useQuery: () => ({
          data: currentUsersList,
          isLoading: false,
        }),
      },
      setUserRole: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      updateUserName: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      forceLogout: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      setUserBranch: {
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
    mockMe = { role: "president", openId: "pres_openid", branchId: "b_gangnam" };
    currentUsersList = mockUsers;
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

  it("president 가 다른 지점 지점장 행에서 역할 버튼이 안 보임", () => {
    mockMe = { role: "president", openId: "pres_openid", branchId: "b_gangnam" };
    currentUsersList = [
      {
        id: "u_bm_other",
        openId: "openid_bm_other",
        name: "타지점장",
        role: "branch_manager",
        branchId: "b_busan",
        createdAt: new Date(),
        mfaEnabled: false,
      },
    ];

    render(<AdminUserApproval />);

    expect(screen.getByText(/타지점장/)).toBeDefined();
    expect(screen.queryByRole("button", { name: "권한 회수" })).toBeNull();
    expect(screen.queryByRole("button", { name: "퇴사" })).toBeNull();
  });

  it("같은 지점·하위 등급이면 보임", () => {
    mockMe = { role: "president", openId: "pres_openid", branchId: "b_gangnam" };
    currentUsersList = [
      {
        id: "u_mgr_same",
        openId: "openid_mgr_same",
        name: "동일지점팀장",
        role: "manager",
        branchId: "b_gangnam",
        createdAt: new Date(),
        mfaEnabled: false,
      },
    ];

    render(<AdminUserApproval />);

    expect(screen.getByText(/동일지점팀장/)).toBeDefined();
    expect(screen.getByRole("button", { name: "권한 회수" })).toBeDefined();
    expect(screen.getByRole("button", { name: "퇴사" })).toBeDefined();
  });

  it("president 가 하위 등급 사용자 카드에서 강제 로그아웃 버튼이 보이고 manager 로 보면 안 보임", () => {
    mockMe = { role: "president", openId: "pres_openid", branchId: "b_gangnam" };
    currentUsersList = [
      {
        id: "u_agent_sub",
        openId: "openid_agent_sub",
        name: "하위상담원",
        role: "agent",
        branchId: "b_gangnam",
        createdAt: new Date(),
        mfaEnabled: false,
      },
    ];

    const { rerender } = render(<AdminUserApproval />);
    expect(screen.getByRole("button", { name: "강제 로그아웃" })).toBeDefined();

    cleanup();
    mockMe = { role: "manager", openId: "mgr_openid", branchId: "b_gangnam" };
    render(<AdminUserApproval />);
    expect(screen.queryByRole("button", { name: "강제 로그아웃" })).toBeNull();
  });

  it("president 가 보면 직원 카드에 지점 선택(select.admin-branch-select-input)이 있다", () => {
    mockMe = { role: "president", openId: "pres_openid", branchId: "b_gangnam" };
    currentUsersList = [
      {
        id: "u_agent_target",
        openId: "openid_agent_target",
        name: "지점배정상담원",
        role: "agent",
        branchId: "b_gangnam",
        createdAt: new Date(),
        mfaEnabled: false,
      },
    ];

    const { container } = render(<AdminUserApproval />);
    const selectEl = container.querySelector("select.admin-branch-select-input");
    expect(selectEl).not.toBeNull();
  });
});
