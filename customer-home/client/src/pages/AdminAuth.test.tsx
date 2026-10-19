import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AdminProtected, AdminLoginPage } from "./AdminAuth";
import { MfaSetup } from "@/components/admin/MfaSetup";
import { AdminReloginBanner, SessionExpiredNotice } from "@/components/admin/SessionExpiredNotice";
import { PendingApprovalNotice } from "@/components/admin/PendingApprovalNotice";
import { ADMIN_AUTH_TEXTS, RELOGIN_NOTICE_KEY } from "@/lib/adminAuthTexts";
import { signOut } from "firebase/auth";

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

beforeEach(() => {
  vi.clearAllMocks();
  try {
    sessionStorage.clear();
  } catch {}
});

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
  const refs: any[] = [];
  let refIndex = 0;

  const dispatcher = {
    useState: (initial: any) => {
      const val = typeof initial === "function" ? initial() : initial;
      if (val === null) {
        return [{ uid: "mgr-001", email: "mgr@coway.test" }, vi.fn()];
      }
      if (val === true) {
        return [false, vi.fn()];
      }
      return [val, vi.fn()];
    },
    useEffect: (fn: any) => {
      fn();
    },
    useMemo: (fn: any) => fn(),
    useCallback: (fn: any) => fn(),
    useRef: (val: any) => {
      const idx = refIndex++;
      if (idx >= refs.length) {
        refs[idx] = { current: val };
      }
      return refs[idx];
    },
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

function evaluateLoginPage() {
  const states: any[] = [];
  const setStates: any[] = [];
  let stateIndex = 0;

  const dispatcher = {
    useState: (initial: any) => {
      const idx = stateIndex++;
      if (idx >= states.length) {
        const val = typeof initial === "function" ? initial() : initial;
        states[idx] = val;
        setStates[idx] = (next: any) => {
          states[idx] = typeof next === "function" ? next(states[idx]) : next;
        };
      }
      return [states[idx], setStates[idx]];
    },
    useEffect: (fn: any) => {
      fn();
    },
    useMemo: (fn: any) => fn(),
    useCallback: (fn: any) => fn(),
    useRef: (val: any) => ({ current: val }),
  };

  const render = () => {
    stateIndex = 0;
    const oldH = (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE?.H;
    try {
      (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H = dispatcher;
      return AdminLoginPage();
    } finally {
      (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H = oldH;
    }
  };

  return { render };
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

  it("authState: 'session_expired' 응답 시 signOut 1회 호출, sessionStorage 플래그 설정, SessionExpiredNotice 가 렌더링된다", () => {
    mockMeData = {
      authState: "session_expired",
    };

    const vdom = evaluateAdminAuth(
      <div data-testid="protected-content">대시보드 본문</div>,
      "manager"
    );

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(RELOGIN_NOTICE_KEY)).toBe("1");

    const sessionExpiredEl = findElement(
      vdom,
      (node) => node?.type === SessionExpiredNotice || node?.type?.name === "SessionExpiredNotice"
    );
    expect(sessionExpiredEl).not.toBeNull();

    const pendingEl = findElement(
      vdom,
      (node) => node?.type === PendingApprovalNotice || node?.type?.name === "PendingApprovalNotice"
    );
    expect(pendingEl).toBeNull();

    const noticeVdom = typeof sessionExpiredEl.type === "function" ? sessionExpiredEl.type(sessionExpiredEl.props) : sessionExpiredEl;
    const str = JSON.stringify(noticeVdom);
    expect(str).toContain(ADMIN_AUTH_TEXTS.redirectingToLogin);
    expect(str).not.toContain("가입 승인");
  });

  it("useSessionExpiredSignOut 은 같은 마운트에서 effect 가 여러 번 실행되어도 signOut 을 1회만 호출한다(무한 루프 방지)", async () => {
    const ref = { current: false };
    let effectFn: any = null;
    const oldH = (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE?.H;
    try {
      (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H = {
        useRef: () => ref,
        useEffect: (fn: any) => { effectFn = fn; },
      };
      const { useSessionExpiredSignOut } = await import("@/components/admin/SessionExpiredNotice");
      useSessionExpiredSignOut(true);
      expect(ref.current).toBe(false);
      effectFn?.();
      expect(signOut).toHaveBeenCalledTimes(1);
      expect(ref.current).toBe(true);

      // 같은 마운트에서 effect 가 다시 트리거되어도 signOut 은 추가 호출되지 않음
      effectFn?.();
      expect(signOut).toHaveBeenCalledTimes(1);
    } finally {
      (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H = oldH;
    }
  });

  it("로그인 화면에서 sessionStorage 표시가 있으면 안내 띠 1회 표시 후 키 삭제 및 닫기 버튼 동작", () => {
    sessionStorage.setItem(RELOGIN_NOTICE_KEY, "1");

    const { render } = evaluateLoginPage();
    let vdom = render();

    const bannerEl = findElement(
      vdom,
      (node) => node?.type === AdminReloginBanner || node?.type?.name === "AdminReloginBanner"
    );
    expect(bannerEl).not.toBeNull();
    expect(sessionStorage.getItem(RELOGIN_NOTICE_KEY)).toBeNull();

    const bannerVdom = typeof bannerEl.type === "function" ? bannerEl.type(bannerEl.props) : bannerEl;
    expect(JSON.stringify(bannerVdom)).toContain(ADMIN_AUTH_TEXTS.reloginNoticeBanner);

    if (bannerEl.props?.onClose) {
      bannerEl.props.onClose();
    }
    vdom = render();
    const closedBannerEl = findElement(
      vdom,
      (node) => node?.type === AdminReloginBanner || node?.type?.name === "AdminReloginBanner"
    );
    expect(closedBannerEl).toBeNull();
  });

  it("정상 응답에서는 signOut 이 호출되지 않는다(0회)", () => {
    mockMeData = {
      role: "manager",
      mfaSetupRequired: false,
      mfaEnabled: true,
      mfaVerified: true,
    };

    evaluateAdminAuth(
      <div data-testid="protected-content">대시보드 본문</div>,
      "manager"
    );

    expect(signOut).toHaveBeenCalledTimes(0);
  });

  it("role: 'pending' 이면 기존 승인 대기(PendingApprovalNotice)가 렌더링되고 signOut 은 호출되지 않는다", () => {
    mockMeData = {
      authState: "ok",
      role: "pending",
      email: "pending@coway.test",
    };

    const vdom = evaluateAdminAuth(
      <div data-testid="protected-content">대시보드 본문</div>,
      "manager"
    );

    expect(signOut).toHaveBeenCalledTimes(0);

    const pendingEl = findElement(
      vdom,
      (node) => node?.type === PendingApprovalNotice || node?.type?.name === "PendingApprovalNotice"
    );
    expect(pendingEl).not.toBeNull();

    const sessionExpiredEl = findElement(
      vdom,
      (node) => node?.type === SessionExpiredNotice || node?.type?.name === "SessionExpiredNotice"
    );
    expect(sessionExpiredEl).toBeNull();
  });

  it("meQuery.data 가 null 일 때 승인 대기가 아니며 로그인 화면(AdminLoginPage)이 렌더링된다", () => {
    mockMeData = null;

    const vdom = evaluateAdminAuth(
      <div data-testid="protected-content">대시보드 본문</div>,
      "manager"
    );

    const pendingEl = findElement(
      vdom,
      (node) => node?.type === PendingApprovalNotice || node?.type?.name === "PendingApprovalNotice"
    );
    expect(pendingEl).toBeNull();

    const sessionExpiredEl = findElement(
      vdom,
      (node) => node?.type === SessionExpiredNotice || node?.type?.name === "SessionExpiredNotice"
    );
    expect(sessionExpiredEl).toBeNull();

    const loginPageEl = findElement(
      vdom,
      (node) => node?.type === AdminLoginPage || node?.type?.name === "AdminLoginPage"
    );
    expect(loginPageEl).not.toBeNull();
  });
});


