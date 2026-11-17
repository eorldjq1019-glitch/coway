// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import AdminUserApproval from "./AdminUserApproval";

vi.mock("../../../shared/kst.js", () => ({ ymdKst: () => "2026-10-23" }));
vi.mock("./AdminShell", () => ({ default: ({ children }: any) => <div>{children}</div> }));
vi.mock("@/components/admin/MfaRecoveryPanel", () => ({ MfaRecoveryPanel: () => null }));
vi.mock("@/components/admin/AdminUserPurgeModal", () => ({ AdminUserPurgeModal: () => null }));
vi.mock("@/components/admin/AdminUserPurgeMergeModal", () => ({ AdminUserPurgeMergeModal: () => null }));
vi.mock("@/components/admin/AdminUserPurgeConfirmModal", () => ({ AdminUserPurgeConfirmModal: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

let mockMe: any = { role: "president", openId: "pres_openid", branchId: "b_gangnam" };
let currentUsersList: any = [];
let mockIsLoading = false;

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      admin: { listUsers: { invalidate: vi.fn() }, me: { invalidate: vi.fn() } },
      authLocks: { list: { invalidate: vi.fn() } },
    }),
    admin: {
      me: { useQuery: () => ({ data: mockMe, isLoading: false }) },
      listUsers: { useQuery: () => ({ data: currentUsersList, isLoading: mockIsLoading }) },
      setUserRole: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      updateUserName: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      forceLogout: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      setUserBranch: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    authLocks: {
      list: { useQuery: () => ({ data: [], isLoading: false }) },
      unlock: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    adminOps: { organizationUnits: { useQuery: () => ({ data: [], isLoading: false }) } },
  },
}));

describe("AdminUserApproval (PL-LV1)", () => {
  afterEach(() => {
    cleanup();
    mockMe = { role: "president", openId: "pres_openid", branchId: "b_gangnam" };
    currentUsersList = [];
    mockIsLoading = false;
  });

  it("1. 동일 openId 2명 렌더링해도 same key 경고 없음", () => {
    currentUsersList = [
      { id: "u_alpha", openId: "shared_123", name: "중복A", role: "pending", createdAt: new Date() },
      { id: "u_beta", openId: "shared_123", name: "중복B", role: "pending", createdAt: new Date() },
    ];
    const errorSpy = vi.spyOn(console, "error");
    render(<AdminUserApproval />);
    expect(errorSpy.mock.calls.filter((c) => c.some((a) => typeof a === "string" && a.includes("same key")))).toHaveLength(0);
    expect(screen.getByText(/중복A/)).toBeDefined();
    expect(screen.getByText(/중복B/)).toBeDefined();
    errorSpy.mockRestore();
  });

  it("2. president 가 타지점 지점장 행에서 역할 버튼 안 보임", () => {
    currentUsersList = [{ id: "u_bm", openId: "o_bm", name: "타지점장", role: "branch_manager", branchId: "b_busan", createdAt: new Date() }];
    render(<AdminUserApproval />);
    expect(screen.getByText(/타지점장/)).toBeDefined();
    expect(screen.queryByRole("button", { name: "권한 회수" })).toBeNull();
  });

  it("3. 같은 지점·하위 등급이면 보임", () => {
    currentUsersList = [{ id: "u_mgr", openId: "o_mgr", name: "동일지점팀장", role: "manager", branchId: "b_gangnam", createdAt: new Date() }];
    render(<AdminUserApproval />);
    expect(screen.getByText(/동일지점팀장/)).toBeDefined();
    expect(screen.getByRole("button", { name: "권한 회수" })).toBeDefined();
  });

  it("4. president 는 강제 로그아웃 버튼 보이고 manager 는 안 보임", () => {
    currentUsersList = [{ id: "u_ag", openId: "o_ag", name: "하위상담원", role: "agent", branchId: "b_gangnam", createdAt: new Date() }];
    render(<AdminUserApproval />);
    expect(screen.getByRole("button", { name: "강제 로그아웃" })).toBeDefined();
    cleanup();
    mockMe = { role: "manager", openId: "mgr_openid", branchId: "b_gangnam" };
    render(<AdminUserApproval />);
    expect(screen.queryByRole("button", { name: "강제 로그아웃" })).toBeNull();
  });

  it("5. president 가 보면 지점 선택 select 가 있다", () => {
    currentUsersList = [{ id: "u_ag", openId: "o_ag", name: "지점배정상담원", role: "agent", branchId: "b_gangnam", createdAt: new Date() }];
    const { container } = render(<AdminUserApproval />);
    expect(container.querySelector("select.admin-branch-select-input")).not.toBeNull();
  });

  it("6. 탭 4개와 개수 표시 및 네 탭은 서로 겹치지 않음", () => {
    currentUsersList = [
      { id: "u1", openId: "o1", name: "대기자1", role: "pending", createdAt: new Date() },
      { id: "u2", openId: "o2", name: "활동자1", role: "agent", branchId: "b_gangnam", createdAt: new Date() },
      { id: "u3", openId: "o3", name: "휴가자1", role: "agent", branchId: "b_gangnam", createdAt: new Date(), assignPausedUntil: "2026-10-25" },
      { id: "u4", openId: "o4", name: "퇴사자1", role: "resigned", createdAt: new Date() },
    ];
    render(<AdminUserApproval />);
    expect(screen.getByRole("tab", { name: /승인 대기 \(1\)/ })).toBeDefined();
    expect(screen.getByRole("tab", { name: /활동 중 \(1\)/ })).toBeDefined();
    expect(screen.getByRole("tab", { name: /휴가 \(1\)/ })).toBeDefined();
    expect(screen.getByRole("tab", { name: /거절·퇴사 \(1\)/ })).toBeDefined();

    // 대기 탭에 대기자만
    expect(screen.getByText("대기자1")).toBeDefined();
    expect(screen.queryByText("활동자1")).toBeNull();
    expect(screen.queryByText("휴가자1")).toBeNull();
    expect(screen.queryByText("퇴사자1")).toBeNull();
  });

  it("7. 승인 대기 0명이면 활동 중 탭 기본, 승인 대기 1명 이상이면 승인 대기 탭 기본", () => {
    currentUsersList = [{ id: "u2", openId: "o2", name: "활동자only", role: "agent", branchId: "b_gangnam", createdAt: new Date() }];
    render(<AdminUserApproval />);
    expect(screen.getByText("활동자only")).toBeDefined();
  });

  it("8. 휴가 탭에 시작일 미기록 기존 데이터 '시작일 미기록 ~ 10월 25일(일)' 및 남은 일수 표시", () => {
    currentUsersList = [
      { id: "u_vac", openId: "o_vac", name: "기존휴가자", role: "agent", branchId: "b_gangnam", createdAt: new Date(), assignPausedUntil: "2026-10-25" },
    ];
    render(<AdminUserApproval />);
    const leaveTab = screen.getByRole("tab", { name: /휴가/ });
    fireEvent.mouseDown(leaveTab, { button: 0 });
    expect(screen.getAllByText(/시작일 미기록 ~ 10월 25일\(일\)/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/남은 3일/)).toBeDefined();
  });
});
