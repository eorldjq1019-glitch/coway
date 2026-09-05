// @ts-ignore
import { JSDOM } from "../../../../../partners-recruiting/node_modules/jsdom/lib/api.js";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
Object.defineProperty(dom.window.document, "oninput", { value: () => {}, configurable: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
["HTMLElement", "HTMLInputElement", "Element", "Node", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent"]
  .forEach((k) => { (globalThis as any)[k] = (dom.window as any)[k]; });

import { describe, it, expect, beforeEach, afterEach, beforeAll, vi } from "vitest";

const TRANSLATIONS: Record<string, string> = {
  "mfa.recoveryResetBtn": "MFA 초기화",
  "mfa.recoverySingleAdminWarning": "복구 가능한 관리자가 1명입니다. 분실 시 복구할 수 없으니 1명 더 지정하세요.",
  "mfa.recoveryResetDialogTitle": "관리자 MFA 초기화",
  "mfa.recoveryResetReasonPlaceholder": "단말기 분실 등 상세 사유",
  "mfa.recoveryResetConfirmBtn": "초기화 실행",
};

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({ t: (key: string) => TRANSLATIONS[key] || key }),
}));

const mockMutate = vi.fn();
vi.mock("@/lib/trpc", () => ({
  trpc: {
    securityMfa: {
      disable: {
        useMutation: ({ onSuccess }: any = {}) => ({
          mutate: (vars: any) => { mockMutate(vars); onSuccess?.(); },
          isPending: false,
        }),
      },
    },
  },
}));

let render: any, fireEvent: any, within: any, cleanup: any, MfaRecoveryPanel: any;
beforeAll(async () => {
  const React = (await import("react")).default;
  (globalThis as any).React = React;
  const rtl = await import("@testing-library/react");
  render = rtl.render;
  fireEvent = rtl.fireEvent;
  within = rtl.within;
  cleanup = rtl.cleanup;
  const mod = await import("./MfaRecoveryPanel");
  MfaRecoveryPanel = mod.MfaRecoveryPanel;
});

afterEach(() => {
  cleanup?.();
  document.body.innerHTML = "";
});

const screen = {
  getByRole: (role: any, options?: any) => within(document.body).getByRole(role, options),
  queryByRole: (role: any, options?: any) => within(document.body).queryByRole(role, options),
  getByText: (text: string | RegExp) => within(document.body).getByText(text),
  getByPlaceholderText: (text: string | RegExp) => within(document.body).getByPlaceholderText(text),
};

describe("MfaRecoveryPanel Component (M52 & M53-A)", () => {
  beforeEach(() => {
    mockMutate.mockClear();
  });

  const managerUser = {
    openId: "target_mgr_01",
    name: "박매니저",
    email: "manager@coway.test",
    role: "manager",
  };

  const developerUser = {
    openId: "target_dev_01",
    name: "김개발",
    email: "dev@coway.test",
    role: "developer",
  };

  it("manager 역할에게는 MFA 초기화 버튼이 렌더링되지 않는다", () => {
    render(
      <MfaRecoveryPanel
        currentUserRole="manager"
        currentUserId="my_open_id"
        targetUser={managerUser}
      />
    );
    expect(screen.queryByRole("button", { name: /MFA 초기화/i })).toBeNull();
  });

  it("복구 가능 계정(super_admin+president)이 1명일 때 상단 경고 배너가 렌더링된다", () => {
    const singleAdminList = [
      { openId: "admin_01", role: "super_admin" },
      { openId: "mgr_01", role: "manager" },
    ];
    render(
      <MfaRecoveryPanel
        variant="banner"
        currentUserRole="super_admin"
        currentUserId="admin_01"
        users={singleAdminList}
      />
    );
    expect(screen.getByRole("alert")).toBeDefined();
    expect(screen.getByText("복구 가능한 관리자가 1명입니다. 분실 시 복구할 수 없으니 1명 더 지정하세요.")).toBeDefined();
  });

  it("복구 가능 계정(super_admin+president)이 2명 이상일 때 경고 배너가 표시되지 않는다", () => {
    const dualAdminList = [
      { openId: "admin_01", role: "super_admin" },
      { openId: "pres_01", role: "president" },
    ];
    render(
      <MfaRecoveryPanel
        variant="banner"
        currentUserRole="super_admin"
        currentUserId="admin_01"
        users={dualAdminList}
      />
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("super_admin 역할에게는 다른 관리자 대상 MFA 초기화 버튼이 렌더링된다", () => {
    render(
      <MfaRecoveryPanel
        currentUserRole="super_admin"
        currentUserId="super_admin_me"
        targetUser={managerUser}
      />
    );
    const btn = screen.getByRole("button", { name: /MFA 초기화/i });
    expect(btn).toBeDefined();
    expect(btn.hasAttribute("disabled")).toBe(false);
  });

  it("president 로그인 시 manager 행 버튼 보임·developer 행 버튼 없음 (M53-A)", () => {
    const { unmount } = render(
      <MfaRecoveryPanel
        currentUserRole="president"
        currentUserId="president_me"
        targetUser={managerUser}
      />
    );
    expect(screen.getByRole("button", { name: /MFA 초기화/i })).toBeDefined();
    unmount();

    render(
      <MfaRecoveryPanel
        currentUserRole="president"
        currentUserId="president_me"
        targetUser={developerUser}
      />
    );
    expect(screen.queryByRole("button", { name: /MFA 초기화/i })).toBeNull();
  });

  it("MFA 초기화 버튼 클릭 및 사유 입력 후 확인 제출 시 disable mutation이 트리거된다 (사용자 이벤트)", () => {
    render(
      <MfaRecoveryPanel
        currentUserRole="president"
        currentUserId="president_me"
        targetUser={managerUser}
      />
    );

    const resetBtn = screen.getByRole("button", { name: /MFA 초기화/i });
    fireEvent.click(resetBtn);

    expect(screen.getByText("관리자 MFA 초기화")).toBeDefined();

    const input = screen.getByPlaceholderText("단말기 분실 등 상세 사유");
    fireEvent.change(input, { target: { value: "단말기 분실로 인한 리셋 요청" } });

    const form = input.closest("form");
    fireEvent.submit(form!);

    expect(mockMutate).toHaveBeenCalledWith({
      targetOpenId: "target_mgr_01",
      reason: "단말기 분실로 인한 리셋 요청",
    });
  });
});
