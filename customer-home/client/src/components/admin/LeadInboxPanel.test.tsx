// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
for (const k of ["window", "document", "HTMLElement", "Element", "Node", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent", "HTMLInputElement", "HTMLButtonElement"]) {
  (globalThis as any)[k] = (dom.window as any)[k];
}
if (globalThis.navigator) Object.defineProperty(globalThis.navigator, "clipboard", { value: { writeText: vi.fn() }, configurable: true });

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { LeadInboxPanel } from "./LeadInboxPanel";
import { AdminInbox } from "../../pages/AdminInbox";

let mockLeads: any[] = [];
const defaultDict: Record<string, string> = {
  "agent.badge": "AI 에이전트", "agent.pendingConfirmation": "대리 접수 대기",
  "agent.confirmed": "대리 접수 확정", "agent.expired": "대리 접수 만료",
  "agent.createConfirmSms": "확인 문자 문구 생성", "inbox.title": "내 상담 목록",
  "inbox.subtitle": "상담 리드", "inbox.myLeads": "내 리드", "inbox.branchLeads": "지점 리드",
  "inbox.landingBadge": "랜딩 접수",
};
let mockT = vi.fn((key: string) => defaultDict[key] || key);

beforeEach(() => {
  cleanup();
  document.body.innerHTML = "<div id='root'></div>";
  mockT.mockImplementation((key: string) => defaultDict[key] || key);
});

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({ t: (k: string) => mockT(k) }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ leadInbox: { list: { invalidate: vi.fn() } } }),
    admin: {
      me: {
        useQuery: () => ({ data: { role: "president" }, isLoading: false }),
      },
      purgeLeadPii: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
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
    consultationsExport: {
      exportCsv: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    hqReportExport: {
      create: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    leadInbox: {
      list: { useQuery: () => ({ data: { items: mockLeads, agentPendingCount: 0 }, isLoading: false, refetch: vi.fn() }) },
      processCancel: { useMutation: (opts?: any) => ({ mutate: () => opts?.onSuccess?.({ success: true }), isPending: false }) },
      processDeletion: { useMutation: (opts?: any) => ({ mutate: () => opts?.onSuccess?.({ success: true, preserved: false }), isPending: false }) },
    },
  },
}));

vi.mock("@/hooks/useLeadInbox", () => ({
  useLeadInbox: () => ({ leads: mockLeads, isLoading: false, isError: false, isFetching: false, refetch: vi.fn() }),
}));
vi.mock("../components/admin/AdminLeadDetailDrawer", () => ({ AdminLeadDetailDrawer: () => <div data-testid="lead-drawer" /> }));
vi.mock("../../pages/AdminShell", () => ({ default: ({ children }: any) => <div data-testid="admin-shell">{children}</div> }));

describe("LeadInboxPanel & Operational Inbox Integration (FIX5-A & M56-C)", () => {
  it("1. 대리 접수 대기 상태의 에이전트 리드에서 배지와 '대리 접수 대기' 칩이 렌더된다", () => {
    const lead = { id: "doc-123", name: "홍길동", phone: "010-1234-5678", source: "agent", status: "agent_pending_confirmation", confirmationToken: "sec_tok_123" };
    const { container, getByText } = render(<LeadInboxPanel lead={lead} />);
    expect(getByText("AI 에이전트")).toBeDefined();
    expect(getByText("대리 접수 대기")).toBeDefined();
    expect(container.querySelector("a")?.getAttribute("href")).toBe("/confirm/sec_tok_123");
  });

  it("2. 확정 및 만료 상태의 에이전트 리드에서 각각 '대리 접수 확정' 및 '대리 접수 만료' 칩이 렌더된다", () => {
    const confirmedLead = { id: "doc-201", name: "이순신", phone: "010-2222-3333", source: "agent", status: "confirmed" };
    const { unmount, getByText } = render(<LeadInboxPanel lead={confirmedLead} />);
    expect(getByText("대리 접수 확정")).toBeDefined();
    unmount();

    const expiredLead = { id: "doc-301", name: "강감찬", phone: "010-4444-5555", source: "agent", status: "expired" };
    const res = render(<LeadInboxPanel lead={expiredLead} />);
    expect(res.getByText("대리 접수 만료")).toBeDefined();
  });

  it("3. 일반 웹 리드(source: web)는 에이전트 패널이 렌더되지 않는다 (null 반환)", () => {
    const webLead = { id: "doc-web-01", name: "김유신", phone: "010-7777-8888", source: "web", status: "new" };
    const { container } = render(<LeadInboxPanel lead={webLead} />);
    expect(container.firstChild).toBeNull();
  });

  it("4. 운영 라우트 AdminInbox에 에이전트 리드가 배정되었을 때 실제 화면에 배지가 표시된다", () => {
    mockLeads = [{ id: "lead-op-01", name: "을지문덕", phone: "010-9999-8888", source: "agent", status: "agent_pending_confirmation", confirmationToken: "op_token_01", slaDueAt: new Date(Date.now() + 3600000).toISOString() }];
    const { getByText } = render(<AdminInbox />);
    expect(getByText("을지문덕")).toBeDefined();
    expect(getByText("AI 에이전트")).toBeDefined();
    expect(getByText("대리 접수 대기")).toBeDefined();
  });

  it("5. t 목이 키를 그대로 반환할 때 렌더링 결과에 한글 리터럴 [가-힣] 0건", () => {
    mockT.mockImplementation((k: string) => k);
    const lead = {
      id: "doc-cancel-del", name: "JohnDoe", phone: "010-0000-0000", source: "agent",
      status: "cancel_requested", confirmationToken: "sec_tok_test", deletionRequestedAt: new Date(),
    };
    const { container } = render(<LeadInboxPanel lead={lead} />);
    const text = container.textContent || "";
    const hasKorean = /[가-힣]/.test(text);
    expect(hasKorean).toBe(false);
  });

  it("6. 프로모션 랜딩 리드(source: promo 객체)는 '랜딩 접수' 배지와 랜딩 경로, utm_source가 렌더된다", () => {
    const promoLead = {
      id: "doc-promo-01",
      name: "홍길동",
      phone: "010-1234-5678",
      source: { channel: "promo", landing: "/p/abc123", utm_source: "meta" },
      status: "new",
    };
    const { getByText, queryByText } = render(<LeadInboxPanel lead={promoLead} />);
    expect(getByText(/랜딩 접수/)).toBeDefined();
    expect(getByText(/\/p\/abc123/)).toBeDefined();
    expect(getByText(/meta/)).toBeDefined();
    expect(queryByText("AI 에이전트")).toBeNull();
  });

  it("7. source가 'agent' 문자열인 리드는 랜딩 배지가 없고 기존 에이전트 배지만 렌더된다", () => {
    const agentLead = {
      id: "doc-agent-01",
      name: "김철수",
      phone: "010-5555-6666",
      source: "agent",
      status: "agent_pending_confirmation",
      confirmationToken: "sec_tok_agent",
    };
    const { getByText, queryByText } = render(<LeadInboxPanel lead={agentLead} />);
    expect(getByText("AI 에이전트")).toBeDefined();
    expect(queryByText(/랜딩 접수/)).toBeNull();
  });
});
