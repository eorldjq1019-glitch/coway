// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { RoleGate } from "./AdminRoleGate";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

vi.mock("@/lib/firebase", () => ({
  firebaseAuth: {},
}));

vi.mock("@/lib/adminPreload", () => ({
  preloadAdminPages: vi.fn(),
}));

vi.mock("firebase/auth", () => ({
  signOut: vi.fn(),
  onAuthStateChanged: (_auth: any, cb: any) => {
    cb({ uid: "test-user", email: "user@coway.test" });
    return () => {};
  },
}));

let mockMeData: any = {};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      auth: { me: { invalidate: vi.fn() } },
    }),
    auth: {
      me: {
        useQuery: () => ({
          data: mockMeData,
          isLoading: false,
          isError: false,
          refetch: vi.fn(),
        }),
      },
    },
    securityMfa: {
      regenerateBackupCodes: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
      challenge: {
        verify: {
          useMutation: () => ({
            mutate: vi.fn(),
            isPending: false,
          }),
        },
      },
      enroll: {
        start: {
          useMutation: () => ({
            mutate: vi.fn(),
            isPending: false,
          }),
        },
        confirm: {
          useMutation: () => ({
            mutate: vi.fn(),
            isPending: false,
          }),
        },
      },
    },
  },
}));

describe("AdminRoleGate", () => {
  const dummyUser = { uid: "test-user", email: "user@coway.test" } as any;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("menuGrants 에서 꺼진 메뉴 → 권한 부족 카드", () => {
    mockMeData = {
      role: "agent",
      mfaEnabled: true,
      mfaVerified: true,
      mfaSetupRequired: false,
      menuGrants: {
        auditLogs: false,
      },
    };

    render(
      <RoleGate user={dummyUser} menuId="auditLogs">
        <div data-testid="secret-content">접근 성공</div>
      </RoleGate>
    );

    expect(screen.queryByTestId("secret-content")).toBeNull();
    expect(screen.getByText("admin.auth.insufficientTitle")).toBeDefined();
  });

  it("켜진 메뉴(기본 minRole 보다 낮은 직급) → 통과", () => {
    // insights 기본 minRole 은 manager, 하지만 agent 에게 켜진 경우
    mockMeData = {
      role: "agent",
      mfaEnabled: true,
      mfaVerified: true,
      mfaSetupRequired: false,
      menuGrants: {
        insights: true,
      },
    };

    render(
      <RoleGate user={dummyUser} menuId="insights">
        <div data-testid="secret-content">접근 성공</div>
      </RoleGate>
    );

    expect(screen.getByTestId("secret-content")).toBeDefined();
  });

  it("숨은 경로는 메뉴 켜져도 minRole 미달이면 거부", () => {
    // partnerHub 메뉴는 켜졌으나 minRole=manager 인 숨은 경로
    mockMeData = {
      role: "agent",
      mfaEnabled: true,
      mfaVerified: true,
      mfaSetupRequired: false,
      menuGrants: {
        partnerHub: true,
      },
    };

    render(
      <RoleGate user={dummyUser} menuId="partnerHub" minRole="manager">
        <div data-testid="secret-content">접근 성공</div>
      </RoleGate>
    );

    expect(screen.queryByTestId("secret-content")).toBeNull();
    expect(screen.getByText("admin.auth.insufficientTitle")).toBeDefined();
  });

  it("menuGrants 없음 → 그 메뉴 기본 minRole 로 rank 판정(agent 가 /audit-logs → 거부)", () => {
    mockMeData = {
      role: "agent",
      mfaEnabled: true,
      mfaVerified: true,
      mfaSetupRequired: false,
      // menuGrants 누락 (구버전 서버)
    };

    render(
      <RoleGate user={dummyUser} menuId="auditLogs">
        <div data-testid="secret-content">접근 성공</div>
      </RoleGate>
    );

    expect(screen.queryByTestId("secret-content")).toBeNull();
    expect(screen.getByText("admin.auth.insufficientTitle")).toBeDefined();
  });

  it("MFA 미검증이면 메뉴가 켜져 있어도 MFA 화면", () => {
    mockMeData = {
      role: "agent",
      mfaEnabled: true,
      mfaVerified: false, // 미검증
      mfaSetupRequired: false,
      mfaEnforced: true,
      menuGrants: {
        dashboard: true,
      },
    };

    render(
      <RoleGate user={dummyUser} menuId="dashboard">
        <div data-testid="secret-content">접근 성공</div>
      </RoleGate>
    );

    expect(screen.queryByTestId("secret-content")).toBeNull();
  });
});
