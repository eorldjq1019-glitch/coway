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
(globalThis as any).Event = dom.window.Event;
(globalThis as any).CustomEvent = dom.window.CustomEvent;
(globalThis as any).MouseEvent = dom.window.MouseEvent;
(globalThis as any).KeyboardEvent = dom.window.KeyboardEvent;
(globalThis as any).HTMLInputElement = dom.window.HTMLInputElement;
(globalThis as any).HTMLButtonElement = dom.window.HTMLButtonElement;

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, within, cleanup } from "@testing-library/react";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

const screen = {
  getByRole: (role: any, options?: any) => within(document.body).getByRole(role, options),
  getByText: (text: string | RegExp) => within(document.body).getByText(text),
  queryByText: (text: string | RegExp) => within(document.body).queryByText(text),
};

let mockDoc: any = null;

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("@/components/admin/NotificationBell", () => ({
  NotificationBell: () => <div data-testid="notification-bell" />,
}));
vi.mock("@/components/admin/AgentStatusBar", () => ({
  AgentStatusBar: () => <div data-testid="agent-status-bar" />,
}));
vi.mock("@/components/admin/MySessionsPanel", () => ({
  MySessionsPanel: () => null,
}));

vi.mock("../lib/trpc.js", () => ({
  trpc: {
    useUtils: () => ({
      admin: { mySessions: { invalidate: vi.fn() } },
    }),
    adminOps: {
      organizationUnits: {
        useQuery: () => ({ data: [], isLoading: false }),
      },
    },
    featureFlags: {
      publicFlags: {
        useQuery: () => ({
          data: { isEmergency: false, flags: [] },
          isLoading: false,
        }),
      },
    },
    admin: {
      me: {
        useQuery: () => ({
          data: { role: "admin", email: "admin@coway.test" },
          isLoading: false,
        }),
      },
      listActiveSessions: {
        useQuery: () => ({ data: [], isLoading: false }),
      },
      mySessions: {
        useQuery: () => ({ data: [], isLoading: false }),
      },
      revokeSession: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    attendance: {
      todayStatus: {
        useQuery: () => ({ data: { status: "ready" }, isLoading: false }),
      },
      setWorkStatus: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    legal: {
      get: {
        useQuery: () => ({
          data: mockDoc,
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
      getForAdmin: {
        useQuery: () => ({
          data: mockDoc,
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
      listVersions: {
        useQuery: () => ({
          data: [],
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
      update: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
    },
  },
}));

import { AdminLegalDocs } from "./AdminLegalDocs";

describe("AdminLegalDocs Component - Placeholder Warning & Button Guard", () => {
  it("문서에 자리표시자({{...}})가 존재하면 경고 배지가 표시되고 공개(개정 저장) 버튼이 비활성화(disabled)된다", () => {
    mockDoc = {
      docId: "privacy_policy",
      title: "개인정보처리방침",
      version: 1,
      effectiveDate: "2026-09-01",
      contentMd: "## 제1조 회사명은 {{COMPANY_NAME}}입니다.",
    };

    render(<AdminLegalDocs />);

    expect(screen.getByText(/자리표시자 잔존/)).toBeDefined();

    const publishBtn = screen.getByRole("button", { name: /개정 저장|공개/ });
    expect(publishBtn.textContent).toContain("개정 저장");
    expect(publishBtn.textContent).toContain("v2");
    expect(publishBtn.hasAttribute("disabled")).toBe(true);
  });

  it("자리표시자가 없는 정상 문서의 경우 경고 배지가 없고 공개(개정 저장) 버튼이 활성화된다", () => {
    mockDoc = {
      docId: "privacy_policy",
      title: "개인정보처리방침",
      version: 1,
      effectiveDate: "2026-09-01",
      contentMd: "## 제1조 회사명은 코웨이 공식대리점입니다.",
    };

    render(<AdminLegalDocs />);

    expect(screen.queryByText(/자리표시자 잔존/)).toBeNull();

    const publishBtn = screen.getByRole("button", { name: /개정 저장|공개/ });
    expect(publishBtn.textContent).toContain("개정 저장");
    expect(publishBtn.textContent).toContain("v2");
    expect(publishBtn.hasAttribute("disabled")).toBe(false);
  });
});
