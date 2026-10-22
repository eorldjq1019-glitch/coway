// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
for (const k of ["window", "document", "HTMLElement", "Element", "Node", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent", "HTMLInputElement", "HTMLButtonElement"]) {
  (globalThis as any)[k] = (dom.window as any)[k];
}

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, cleanup, within } from "@testing-library/react";

const screen = {
  getByRole: (role: any, options?: any) => within(document.body).getByRole(role, options),
  getByText: (text: string | RegExp) => within(document.body).getByText(text),
  queryByText: (text: string | RegExp) => within(document.body).queryByText(text),
  getAllByText: (text: string | RegExp) => within(document.body).getAllByText(text),
  getByTestId: (id: string) => within(document.body).getByTestId(id),
  queryByTestId: (id: string) => within(document.body).queryByTestId(id),
};

const mockMyLead = { id: "lead-my", name: "홍길동_내리드", phone: "010-1111-2222", slaDueAt: new Date().toISOString() };
const mockBranchLead = { id: "lead-branch", name: "이순신_지점미배정", phone: "010-3333-4444", slaDueAt: new Date().toISOString() };
const mockOverlapLead = { id: "lead-overlap", name: "강감찬_공통미배정", phone: "010-5555-6666", slaDueAt: new Date().toISOString() };
const mockUnassignedLead = { id: "lead-hq", name: "을지문덕_본사미배정", phone: "010-7777-8888", slaDueAt: new Date().toISOString() };

const mockListUseQuery = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ leadInbox: { list: { fetch: vi.fn() } } }),
    admin: {
      me: {
        useQuery: () => ({ data: { role: "president" }, isLoading: false, isError: false }),
      },
    },
    leadInbox: {
      list: {
        useQuery: (...args: any[]) => mockListUseQuery(...args),
      },
    },
  },
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({ t: (_k: string, opts?: any) => opts?.defaultValue ?? _k }),
}));

vi.mock("./AdminShell", () => ({
  default: ({ children }: any) => <div data-testid="admin-shell">{children}</div>,
}));
vi.mock("../components/admin/AdminLeadDetailDrawer", () => ({ AdminLeadDetailDrawer: () => null }));
vi.mock("../components/admin/LeadInboxPanel", () => ({ LeadInboxPanel: () => null }));
vi.mock("../components/admin/AdminInboxExportButton", () => ({ AdminInboxExportButton: () => null }));
vi.mock("../components/admin/HqReportExportButton", () => ({ HqReportExportButton: () => null }));

import { AdminInbox } from "./AdminInbox";

describe("AdminInbox — 미배정 탭 및 스코프 통합 (ADMIN_FIX_3_UNASSIGNED)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListUseQuery.mockImplementation((input: any, opts?: any) => {
      if (opts?.enabled === false) {
        return { data: undefined, isLoading: false, isError: false, isFetching: false, refetch: vi.fn() };
      }
      if (input?.scope === "branch" && input?.status === "unassigned") {
        return {
          data: { items: [mockBranchLead, mockOverlapLead], agentPendingCount: 0 },
          isLoading: false, isError: false, isFetching: false, refetch: vi.fn(),
        };
      }
      if (input?.scope === "unassigned") {
        return {
          data: { items: [mockOverlapLead, mockUnassignedLead], agentPendingCount: 0 },
          isLoading: false, isError: false, isFetching: false, refetch: vi.fn(),
        };
      }
      if (input?.scope === "my") {
        return {
          data: { items: [mockMyLead], agentPendingCount: 0 },
          isLoading: false, isError: false, isFetching: false, refetch: vi.fn(),
        };
      }
      return {
        data: { items: [], agentPendingCount: 0 },
        isLoading: false, isError: false, isFetching: false, refetch: vi.fn(),
      };
    });
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = "";
  });

  it("1. all 탭에서는 {scope:'my'} 만 활성 쿼리로 호출되고 내 배정 리드만 렌더된다", () => {
    render(<AdminInbox />);

    expect(mockListUseQuery).toHaveBeenCalledWith({ scope: "my" }, expect.any(Object));
    expect(mockListUseQuery).toHaveBeenCalledWith({ scope: "unassigned" }, expect.objectContaining({ enabled: false }));

    expect(screen.getByText("홍길동_내리드")).toBeDefined();
    expect(screen.queryByText("이순신_지점미배정")).toBeNull();
    expect(screen.queryByText("강감찬_공통미배정")).toBeNull();
    expect(screen.queryByText("을지문덕_본사미배정")).toBeNull();
  });

  it("2. 미배정 탭 클릭 시 {scope:'branch', status:'unassigned'} 와 {scope:'unassigned'} 로 호출되고 중복 없이 합쳐져 렌더된다", () => {
    render(<AdminInbox />);

    fireEvent.click(screen.getByText("미배정"));

    expect(mockListUseQuery).toHaveBeenCalledWith(
      { scope: "branch", status: "unassigned" },
      expect.any(Object)
    );
    expect(mockListUseQuery).toHaveBeenCalledWith(
      { scope: "unassigned" },
      expect.objectContaining({ enabled: true })
    );

    expect(screen.getByText("이순신_지점미배정")).toBeDefined();
    expect(screen.getByText("강감찬_공통미배정")).toBeDefined();
    expect(screen.getByText("을지문덕_본사미배정")).toBeDefined();

    const overlapElements = screen.getAllByText("강감찬_공통미배정");
    expect(overlapElements).toHaveLength(1);
  });

  it("3. 미배정 탭에서는 상단 내/지점 스코프 토글과 무관하게 branch unassigned 스코프를 유지한다", () => {
    render(<AdminInbox />);

    fireEvent.click(screen.getByText("미배정"));
    fireEvent.click(screen.getByText("내 배정 상담"));

    expect(mockListUseQuery).toHaveBeenLastCalledWith(
      { scope: "unassigned" },
      expect.objectContaining({ enabled: true })
    );

    fireEvent.click(screen.getByText("전체"));
    expect(mockListUseQuery).toHaveBeenCalledWith({ scope: "my" }, expect.any(Object));
  });

  it("4. 칩 marketingOnly=true 시 leadInbox.list.useQuery 입력에 marketingConsent: true 포함된다", () => {
    render(<AdminInbox />);

    const marketingBtn = screen.getByTestId("filter-chip-marketing");
    fireEvent.click(marketingBtn);

    expect(mockListUseQuery).toHaveBeenCalledWith(
      expect.objectContaining({ marketingConsent: true }),
      expect.any(Object)
    );
  });

  it("5. 칩 source 선택 시 leadInbox.list.useQuery 입력에 source 가 포함된다", () => {
    render(<AdminInbox />);

    const promoBtn = screen.getByTestId("filter-chip-source-promo");
    fireEvent.click(promoBtn);

    expect(mockListUseQuery).toHaveBeenCalledWith(
      expect.objectContaining({ source: "promo" }),
      expect.any(Object)
    );
  });

  it("6. 상담 목록이 truncated이면 안내 배너가 표시된다", () => {
    const manyLeads = Array.from({ length: 300 }, (_, i) => ({
      id: `lead-${i}`,
      name: `리드_${i}`,
      phone: "010-0000-0000",
      slaDueAt: new Date().toISOString(),
    }));
    mockListUseQuery.mockReturnValue({
      data: { items: manyLeads, agentPendingCount: 0, truncated: true },
      isLoading: false, isError: false, isFetching: false, refetch: vi.fn(),
    });

    render(<AdminInbox />);
    expect(screen.getByTestId("inbox-limit-text")).toBeDefined();
  });
});
