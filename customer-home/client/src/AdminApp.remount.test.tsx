// @vitest-environment jsdom
import React, { useEffect, useState, useRef } from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { Router as WouterRouter } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { ADMIN_BASE } from "@/lib/adminPath";
import { trpc } from "@/lib/trpc";
import { AdminAppContent } from "./AdminApp";

let dashboardMountCount = 0;
let dashboardUnmountCount = 0;
let adminProtectedMountCount = 0;
let authMeFetchCount = 0;

vi.mock("./hooks/useFeatureFlags", () => ({
  useFeatureFlags: () => ({
    isEmergency: false,
    flags: [],
    flagRecord: {},
    isEnabled: () => true,
    getMessage: () => "",
    isLoading: false,
  }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    auth: {
      me: {
        useQuery: (_input: any, options?: { enabled?: boolean; refetchOnMount?: string | boolean }) => {
          const enabled = options?.enabled !== false;
          // React Query behavior: refetchOnMount triggers network fetch on mount
          const isMount = useRef(true);
          if (enabled && isMount.current) {
            authMeFetchCount++;
            isMount.current = false;
          }
          return {
            data: { role: "agent", openId: "agent-1" },
            isLoading: false,
            isError: false,
            refetch: vi.fn(),
          };
        },
      },
    },
  },
}));

vi.mock("./pages/AdminDashboard", () => ({
  default: () => {
    useEffect(() => {
      dashboardMountCount++;
      return () => {
        dashboardUnmountCount++;
      };
    }, []);
    return <div data-testid="admin-dashboard">Admin Dashboard Content</div>;
  },
}));

vi.mock("./pages/AdminAuth", () => ({
  AdminProtected: ({ children }: { children: React.ReactNode; minRole?: string }) => {
    useEffect(() => {
      adminProtectedMountCount++;
    }, []);
    // RoleGate calls trpc.auth.me with refetchOnMount: "always"
    trpc.auth.me.useQuery(undefined, { refetchOnMount: "always" });
    return <div data-testid="admin-protected">{children}</div>;
  },
  AdminLoginPage: () => <div data-testid="admin-login">Login Page</div>,
}));

describe("HFX14: AdminApp remount loop prevention", () => {
  beforeEach(() => {
    dashboardMountCount = 0;
    dashboardUnmountCount = 0;
    adminProtectedMountCount = 0;
    authMeFetchCount = 0;
    vi.clearAllMocks();
  });

  it("AdminAppContent 부모가 여러 번 다시 그려져도 화면 컴포넌트 마운트 수는 1로 유지되고 auth.me 호출이 재렌더마다 늘지 않는다", async () => {
    const { hook } = memoryLocation({ path: ADMIN_BASE, static: true });

    let triggerRerender: () => void = () => {};

    function Wrapper() {
      const [, setTick] = useState(0);
      triggerRerender = () => setTick((t) => t + 1);
      return (
        <WouterRouter hook={hook}>
          <AdminAppContent />
        </WouterRouter>
      );
    }

    render(<Wrapper />);

    // 대시보드 화면이 렌더링될 때까지 대기
    expect(await screen.findByTestId("admin-dashboard")).toBeDefined();

    // 초기 마운트 시 대시보드 및 RoleGate 마운트 수는 정확히 1
    expect(dashboardMountCount).toBe(1);
    expect(adminProtectedMountCount).toBe(1);
    expect(authMeFetchCount).toBe(1);

    // 부모 AdminAppContent를 5회 연속 강제 다시 그리기 (re-render)
    await act(async () => {
      for (let i = 0; i < 5; i++) {
        triggerRerender();
      }
    });

    // 재렌더 후에도 마운트 수는 여전히 1 (언마운트 0, 재마운트 0)
    expect(dashboardMountCount).toBe(1);
    expect(dashboardUnmountCount).toBe(0);
    expect(adminProtectedMountCount).toBe(1);

    // RoleGate가 재마운트되지 않으므로 auth.me 호출 수도 늘어나지 않고 1로 유지
    expect(authMeFetchCount).toBe(1);
  });
});
