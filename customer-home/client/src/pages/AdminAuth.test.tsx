import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi } from "vitest";
import { AdminProtected } from "./AdminAuth";
import { MfaSetup } from "@/components/admin/MfaSetup";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

vi.mock("@/lib/firebase", () => ({
  firebaseAuth: {},
}));

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth: any, cb: (user: any) => void) => {
    cb({ uid: "mgr-001", email: "mgr@coway.test" });
    return () => {};
  },
  signOut: vi.fn(),
}));

let mockMeData: any = {
  role: "manager",
  mfaSetupRequired: true,
  mfaEnabled: false,
  mfaVerified: false,
};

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

function findElement(node: any, predicate: (el: any) => boolean): any {
  if (!node || typeof node !== "object") return null;
  if (predicate(node)) return node;
  const children = node.props?.children;
  if (Array.isArray(children)) {
    for (const child of children) {
      const found = findElement(child, predicate);
      if (found) return found;
    }
  } else if (children) {
    return findElement(children, predicate);
  }
  return null;
}

function evaluateAdminAuth(children: React.ReactNode, minRole: "agent" | "manager" = "manager") {
  const dispatcher = {
    useState: (initial: any) => {
      if (initial === null) {
        return [{ uid: "mgr-001", email: "mgr@coway.test" }, vi.fn()];
      }
      if (initial === true) {
        return [false, vi.fn()];
      }
      return [initial, vi.fn()];
    },
    useEffect: (fn: any) => {
      fn();
    },
    useMemo: (fn: any) => fn(),
    useCallback: (fn: any) => fn(),
    useRef: (val: any) => ({ current: val }),
  };

  const oldH = (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE?.H;
  try {
    (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H = dispatcher;
    // 1. Evaluate AdminProtected
    const protectedEl = AdminProtected({ minRole, children });
    // 2. Evaluate RoleGate returned by AdminProtected
    if (typeof protectedEl?.type === "function") {
      return protectedEl.type(protectedEl.props);
    }
    return protectedEl;
  } finally {
    (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H = oldH;
  }
}

describe("AdminAuth Component - RoleGate & MFA Branch", () => {
  it("mfaSetupRequired: true 응답 시 등록 화면(MfaSetup)이 렌더링된다", () => {
    mockMeData = {
      role: "manager",
      mfaSetupRequired: true,
      mfaEnabled: false,
      mfaVerified: false,
    };

    const vdom = evaluateAdminAuth(
      <div data-testid="protected-content">대시보드 본문</div>,
      "manager"
    );

    // MfaSetup 컴포넌트가 렌더 트리에 존재하는지 확인
    const mfaSetupEl = findElement(vdom, (node) => node?.type === MfaSetup || node?.type?.name === "MfaSetup");
    expect(mfaSetupEl).not.toBeNull();

    // 보호된 컨텐츠는 렌더링되지 않아야 함
    const protectedContent = findElement(vdom, (node) => node?.props?.["data-testid"] === "protected-content");
    expect(protectedContent).toBeNull();
  });

  it("MFA 완료(mfaEnabled: true, mfaVerified: true, mfaSetupRequired: false) 상태에서는 보호된 컨텐츠가 렌더링된다", () => {
    mockMeData = {
      role: "manager",
      mfaSetupRequired: false,
      mfaEnabled: true,
      mfaVerified: true,
    };

    const vdom = evaluateAdminAuth(
      <div data-testid="protected-content">대시보드 본문</div>,
      "manager"
    );

    // 보호된 컨텐츠가 렌더 트리에 존재함
    const protectedContent = findElement(vdom, (node) => node?.props?.["data-testid"] === "protected-content");
    expect(protectedContent).not.toBeNull();

    // MfaSetup은 렌더링되지 않아야 함
    const mfaSetupEl = findElement(vdom, (node) => node?.type === MfaSetup || node?.type?.name === "MfaSetup");
    expect(mfaSetupEl).toBeNull();
  });

  it("mfaEnforced: false + mfaEnabled: false 인 president 가 MfaSetup 없이 children 을 렌더한다", () => {
    mockMeData = {
      role: "president",
      mfaEnforced: false,
      mfaSetupRequired: false,
      mfaEnabled: false,
      mfaVerified: false,
    };

    const vdom = evaluateAdminAuth(
      <div data-testid="protected-content">대표 대시보드 본문</div>,
      "manager"
    );

    const protectedContent = findElement(vdom, (node) => node?.props?.["data-testid"] === "protected-content");
    expect(protectedContent).not.toBeNull();

    const mfaSetupEl = findElement(vdom, (node) => node?.type === MfaSetup || node?.type?.name === "MfaSetup");
    expect(mfaSetupEl).toBeNull();
  });

  it("mfaEnforced 필드 없음 + mfaEnabled: false 면 기본 강제(mfaEnforced: true)로 MfaSetup 이 뜬다", () => {
    mockMeData = {
      role: "president",
      mfaSetupRequired: false,
      mfaEnabled: false,
      mfaVerified: false,
    };

    const vdom = evaluateAdminAuth(
      <div data-testid="protected-content">대표 대시보드 본문</div>,
      "manager"
    );

    const mfaSetupEl = findElement(vdom, (node) => node?.type === MfaSetup || node?.type?.name === "MfaSetup");
    expect(mfaSetupEl).not.toBeNull();

    const protectedContent = findElement(vdom, (node) => node?.props?.["data-testid"] === "protected-content");
    expect(protectedContent).toBeNull();
  });
});
