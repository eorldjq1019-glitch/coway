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
    t: (key: string, params?: Record<string, any>) => {
      if (params && Object.keys(params).length > 0) {
        let res = key;
        for (const [k, v] of Object.entries(params)) {
          res += `[${k}:${v}]`;
        }
        return res;
      }
      return key;
    },
  }),
}));

vi.mock("@/lib/firebase", () => ({
  firebaseAuth: {},
}));

let authStateCallback: ((user: any) => void) | null = null;
let currentAuthUser: any = { uid: "mgr-001", email: "mgr@coway.test" };

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth: any, cb: (user: any) => void) => {
    authStateCallback = cb;
    cb(currentAuthUser);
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

let authMeCache: any = undefined;
let meQueryRequestCount = 0;
let lastMeQueryOptions: any = null;

const mockClear = vi.fn(() => {
  authMeCache = undefined;
});

const mockQueryClient = {
  clear: mockClear,
};

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => mockQueryClient,
}));

beforeEach(() => {
  vi.clearAllMocks();
  currentAuthUser = { uid: "mgr-001", email: "mgr@coway.test" };
  authStateCallback = null;
  authMeCache = undefined;
  meQueryRequestCount = 0;
  lastMeQueryOptions = null;
  mockMeData = {
    role: "manager",
    mfaSetupRequired: true,
    mfaEnabled: false,
    mfaVerified: false,
  };
  try {
    sessionStorage.clear();
  } catch {}
});

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      auth: { me: { invalidate: vi.fn() } },
    }),
    auth: {
      me: {
        useQuery: (_input?: any, options?: any) => {
          lastMeQueryOptions = options;
          if (authMeCache === undefined) {
            meQueryRequestCount++;
            authMeCache = mockMeData;
          }
          return {
            data: authMeCache,
            isLoading: false,
            isError: false,
            refetch: vi.fn(),
          };
        },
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

function evaluateAdminAuth(children: React.ReactNode, minRole: "agent" | "manager" | "president" = "manager") {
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

  it("auth.me 가 session_expired 응답 후 signOut -> 다시 로그인 시 auth.me 재요청(요청 횟수 증가) 및 정상 응답 시 signOut 추가 호출 없음(총 1회)", () => {
    mockMeData = {
      authState: "session_expired",
    };
    currentAuthUser = { uid: "mgr-001", email: "mgr@coway.test" };

    // 1. 초기 렌더링: session_expired 응답으로 signOut 1회 호출
    evaluateAdminAuth(
      <div data-testid="protected-content">대시보드 본문</div>,
      "manager"
    );

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(meQueryRequestCount).toBe(1);
    expect(lastMeQueryOptions?.refetchOnMount).toBe("always");
    expect(mockClear).toHaveBeenCalledTimes(0);

    // 2. signOut 후 onAuthStateChanged(null) 발생 -> clear() 호출
    authStateCallback?.(null);
    expect(mockClear).toHaveBeenCalledTimes(1);

    // 3. 다른(또는 같은) 사용자로 다시 로그인 -> clear() 호출
    mockMeData = {
      role: "president",
      authState: "ok",
      mfaEnforced: false,
    };
    currentAuthUser = { uid: "pres-001", email: "president@coway.test" };
    authStateCallback?.(currentAuthUser);
    expect(mockClear).toHaveBeenCalledTimes(2);

    // 4. 재로그인 후 대시보드 진입
    evaluateAdminAuth(
      <div data-testid="protected-content">대표 대시보드 본문</div>,
      "manager"
    );

    // 캐시가 비워져 auth.me 가 다시 요청되어 요청 횟수 증가 단언
    expect(meQueryRequestCount).toBe(2);

    // 서버가 이번엔 정상(role president, authState ok)을 주어 signOut 이 추가로 불리지 않음 (총 1회)
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("agent·president 거부 카드에 영문 role 없음 및 한글 직책 확인", () => {
    mockMeData = {
      role: "agent",
      authState: "ok",
      mfaEnforced: false,
    };
    currentAuthUser = { uid: "agent-001", email: "agent@coway.test" };
    const agentDom = evaluateAdminAuth(
      <div>관리자 전용</div>,
      "president"
    );
    // 거부 카드의 p 태그 확인
    const pEl = findElement(agentDom, (n) => n?.type === "p");
    expect(pEl).not.toBeNull();
    // 영문 role "agent" 가 직접 쓰이지 않고 한글 "상담원" 으로 변환됨
    expect(pEl.props.children).not.toContain("현재 직책: agent");
    expect(JSON.stringify(pEl.props)).toContain("상담원");
  });

  it("같은 uid 의 onAuthStateChanged 재호출(토큰 갱신)에서는 clear 가 일어나지 않는다(캐시 유지 단언 — 요청 횟수 그대로)", () => {
    mockMeData = {
      role: "president",
      authState: "ok",
      mfaEnforced: false,
    };
    currentAuthUser = { uid: "user-same", email: "president@coway.test" };

    // 1. 최초 진입 시 auth.me 1회 요청
    evaluateAdminAuth(
      <div data-testid="protected-content">대표 대시보드 본문</div>,
      "manager"
    );
    expect(meQueryRequestCount).toBe(1);
    const clearCallCountBefore = mockClear.mock.calls.length;

    // 2. 같은 uid 로 토큰 갱신 (onAuthStateChanged 재호출)
    authStateCallback?.({ uid: "user-same", email: "president@coway.test" });

    // clear 가 일어나지 않음 단언
    expect(mockClear.mock.calls.length).toBe(clearCallCountBefore);

    // 3. 캐시가 유지되어 요청 횟수가 그대로 유지됨 단언
    evaluateAdminAuth(
      <div data-testid="protected-content">대표 대시보드 본문</div>,
      "manager"
    );
    expect(meQueryRequestCount).toBe(1);
  });
});


