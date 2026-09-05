// @ts-ignore
import { JSDOM } from "../../../../../partners-recruiting/node_modules/jsdom/lib/api.js";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).HTMLElement = dom.window.HTMLElement;
(globalThis as any).Element = dom.window.Element;
(globalThis as any).Node = dom.window.Node;
(globalThis as any).Event = dom.window.Event;
(globalThis as any).CustomEvent = dom.window.CustomEvent;
(globalThis as any).MouseEvent = dom.window.MouseEvent;
(globalThis as any).KeyboardEvent = dom.window.KeyboardEvent;
(globalThis as any).HTMLInputElement = dom.window.HTMLInputElement;
(globalThis as any).HTMLButtonElement = dom.window.HTMLButtonElement;
if (globalThis.navigator) {
  Object.defineProperty(globalThis.navigator, "clipboard", {
    value: { writeText: vi.fn() },
    configurable: true,
  });
}

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { LeadInboxPanel } from "./LeadInboxPanel";
import { AdminInbox } from "../../pages/AdminInbox";

let mockLeads: any[] = [];

beforeEach(() => {
  cleanup();
  document.body.innerHTML = "<div id='root'></div>";
});

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => {
      const dict: Record<string, string> = {
        "agent.badge": "AI 에이전트",
        "agent.pendingConfirmation": "대리 접수 대기",
        "agent.confirmed": "대리 접수 확정",
        "agent.expired": "대리 접수 만료",
        "agent.createConfirmSms": "확인 문자 문구 생성",
        "inbox.title": "인박스",
        "inbox.subtitle": "상담 리드",
        "inbox.myLeads": "내 리드",
        "inbox.branchLeads": "지점 리드",
      };
      return dict[key] || key;
    },
  }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      leadInbox: { list: { invalidate: vi.fn() } },
    }),
    leadInbox: {
      list: {
        useQuery: () => ({
          data: { items: mockLeads, agentPendingCount: 0 },
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
      processCancel: {
        useMutation: (opts?: any) => ({
          mutate: (args: any) => opts?.onSuccess?.({ success: true }),
          isPending: false,
        }),
      },
      processDeletion: {
        useMutation: (opts?: any) => ({
          mutate: (args: any) => opts?.onSuccess?.({ success: true, preserved: false }),
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("@/hooks/useLeadInbox", () => ({
  useLeadInbox: () => ({
    leads: mockLeads,
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
}));

vi.mock("../components/admin/AdminLeadDetailDrawer", () => ({
  AdminLeadDetailDrawer: () => <div data-testid="lead-drawer" />,
}));

vi.mock("../../pages/AdminShell", () => ({
  default: ({ children }: any) => <div data-testid="admin-shell">{children}</div>,
}));

describe("LeadInboxPanel & Operational Inbox Integration (FIX5-A)", () => {
  it("1. 대리 접수 대기 상태의 에이전트 리드에서 배지와 '대리 접수 대기' 칩이 렌더된다", () => {
    const lead = {
      id: "doc-123",
      name: "홍길동",
      phone: "010-1234-5678",
      source: "agent",
      status: "agent_pending_confirmation",
      confirmationToken: "sec_tok_123",
    };
    const { container, getByText } = render(<LeadInboxPanel lead={lead} />);
    expect(getByText("AI 에이전트")).toBeDefined();
    expect(getByText("대리 접수 대기")).toBeDefined();
    const link = container.querySelector("a");
    expect(link?.getAttribute("href")).toBe("/confirm/sec_tok_123");
  });

  it("2. 확정 및 만료 상태의 에이전트 리드에서 각각 '대리 접수 확정' 및 '대리 접수 만료' 칩이 렌더된다", () => {
    const confirmedLead = {
      id: "doc-201",
      name: "이순신",
      phone: "010-2222-3333",
      source: "agent",
      status: "confirmed",
    };
    const { unmount, getByText } = render(<LeadInboxPanel lead={confirmedLead} />);
    expect(getByText("대리 접수 확정")).toBeDefined();
    unmount();

    const expiredLead = {
      id: "doc-301",
      name: "강감찬",
      phone: "010-4444-5555",
      source: "agent",
      status: "expired",
    };
    const res = render(<LeadInboxPanel lead={expiredLead} />);
    expect(res.getByText("대리 접수 만료")).toBeDefined();
  });

  it("3. 일반 웹 리드(source: web)는 에이전트 패널이 렌더되지 않는다 (null 반환)", () => {
    const webLead = {
      id: "doc-web-01",
      name: "김유신",
      phone: "010-7777-8888",
      source: "web",
      status: "new",
    };
    const { container } = render(<LeadInboxPanel lead={webLead} />);
    expect(container.firstChild).toBeNull();
  });

  it("4. 운영 라우트 AdminInbox에 에이전트 리드가 배정되었을 때 실제 화면에 배지가 표시된다", () => {
    mockLeads = [
      {
        id: "lead-op-01",
        name: "을지문덕",
        phone: "010-9999-8888",
        source: "agent",
        status: "agent_pending_confirmation",
        confirmationToken: "op_token_01",
        slaDueAt: new Date(Date.now() + 3600000).toISOString(),
      },
    ];

    const { getByText } = render(<AdminInbox />);
    expect(getByText("을지문덕")).toBeDefined();
    expect(getByText("AI 에이전트")).toBeDefined();
    expect(getByText("대리 접수 대기")).toBeDefined();
  });
});
