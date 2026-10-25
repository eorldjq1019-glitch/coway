// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).location = dom.window.location;
(globalThis as any).localStorage = dom.window.localStorage;
(globalThis as any).addEventListener = dom.window.addEventListener.bind(dom.window);
(globalThis as any).removeEventListener = dom.window.removeEventListener.bind(dom.window);
(globalThis as any).HTMLElement = dom.window.HTMLElement;
(globalThis as any).Element = dom.window.Element;
(globalThis as any).Node = dom.window.Node;

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import fs from "fs";
import path from "path";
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
        }),
      },
    },
  },
}));

const dummyUser: any = {
  uid: "test-user",
  email: "user@coway.test",
};

describe("PL-GATE1: darkForbidden", () => {
  beforeEach(() => {
    mockMeData = {
      role: "agent",
      mfaEnabled: true,
      mfaVerified: true,
      mfaSetupRequired: false,
    };
    (globalThis as any).localStorage = dom.window.localStorage;
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    (globalThis as any).localStorage = dom.window.localStorage;
    window.localStorage.clear();
  });

  it("(a) localStorage admin-theme = dark 에서 권한 모자란 역할로 RoleGate 렌더 → main 에 admin-auth-page, admin-shell, admin-shell-dark 모두 있음", () => {
    window.localStorage.setItem("admin-theme", "dark");
    const { container } = render(
      <RoleGate user={dummyUser} minRole="manager">
        <div data-testid="secret-content">접근 성공</div>
      </RoleGate>
    );

    const mainEl = container.querySelector("main");
    expect(mainEl).not.toBeNull();
    expect(mainEl?.classList.contains("admin-auth-page")).toBe(true);
    expect(mainEl?.classList.contains("admin-shell")).toBe(true);
    expect(mainEl?.classList.contains("admin-shell-dark")).toBe(true);
  });

  it("(b) admin-theme = light (또는 없음) → admin-auth-page 만 있고 admin-shell-dark 는 없다", () => {
    window.localStorage.setItem("admin-theme", "light");
    const { container } = render(
      <RoleGate user={dummyUser} minRole="manager">
        <div data-testid="secret-content">접근 성공</div>
      </RoleGate>
    );

    const mainEl = container.querySelector("main");
    expect(mainEl).not.toBeNull();
    expect(mainEl?.classList.contains("admin-auth-page")).toBe(true);
    expect(mainEl?.classList.contains("admin-shell-dark")).toBe(false);
  });

  it("(c) admin-theme = green → 어두운 쪽(resolveAdminTheme 규칙 그대로)", () => {
    window.localStorage.setItem("admin-theme", "green");
    const { container } = render(
      <RoleGate user={dummyUser} minRole="manager">
        <div data-testid="secret-content">접근 성공</div>
      </RoleGate>
    );

    const mainEl = container.querySelector("main");
    expect(mainEl).not.toBeNull();
    expect(mainEl?.classList.contains("admin-auth-page")).toBe(true);
    expect(mainEl?.classList.contains("admin-shell")).toBe(true);
    expect(mainEl?.classList.contains("admin-shell-dark")).toBe(true);
  });

  it("(d) localStorage.getItem 이 예외를 던지게 목 → 렌더가 죽지 않고 밝은 쪽", () => {
    vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
      throw new Error("SecurityError: localStorage blocked");
    });

    const { container } = render(
      <RoleGate user={dummyUser} minRole="manager">
        <div data-testid="secret-content">접근 성공</div>
      </RoleGate>
    );

    const mainEl = container.querySelector("main");
    expect(mainEl).not.toBeNull();
    expect(mainEl?.classList.contains("admin-auth-page")).toBe(true);
    expect(mainEl?.classList.contains("admin-shell-dark")).toBe(false);
  });

  it("(e) 원문 검사: AdminAuth.css 에 .admin-auth-page.admin-shell 규칙과 그 안의 display: grid 가 있다", () => {
    const cssPath = path.resolve(__dirname, "AdminAuth.css");
    const cssContent = fs.readFileSync(cssPath, "utf-8");
    expect(cssContent).toMatch(/\.admin-auth-page\.admin-shell\s*\{[^}]*display:\s*grid/);
  });
});
