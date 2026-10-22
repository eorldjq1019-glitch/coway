// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
for (const k of ["window", "document", "HTMLElement", "Element", "Node", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent", "HTMLInputElement", "HTMLButtonElement"]) {
  (globalThis as any)[k] = (dom.window as any)[k];
}

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, cleanup, within, act } from "@testing-library/react";

const screen = {
  getByRole: (role: any, options?: any) => within(document.body).getByRole(role, options),
  getByText: (text: string | RegExp) => within(document.body).getByText(text),
  queryByText: (text: string | RegExp) => within(document.body).queryByText(text),
  getAllByText: (text: string | RegExp) => within(document.body).getAllByText(text),
  getByTestId: (id: string) => within(document.body).getByTestId(id),
  queryByTestId: (id: string) => within(document.body).queryByTestId(id),
};

const mockListUseQuery = vi.fn();
const mockListFetch = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      leadInbox: {
        list: {
          fetch: (...args: any[]) => mockListFetch(...args),
        },
      },
    }),
    admin: {
      me: {
        useQuery: () => ({ data: { role: "agent", branchId: "b1", openId: "me" }, isLoading: false, isError: false }),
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

import AdminInbox from "./AdminInbox";

describe("AdminInbox — 상담원(agent) 범위 및 더 보기 페이징", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = "<div id='root'></div>";
  });

  it("상담원으로 '지점 전체' 선택 시 서버 응답(미배정+본인, 동료 제외) 그대로 렌더", () => {
    const agentLeads = [
      { id: "lead-unassigned-1", name: "미배정고객_1", phone: "010-1111-1111", slaDueAt: new Date().toISOString() },
      { id: "lead-unassigned-2", name: "미배정고객_2", phone: "010-2222-2222", slaDueAt: new Date().toISOString() },
      { id: "lead-my-1", name: "본인배정고객_1", phone: "010-3333-3333", slaDueAt: new Date().toISOString() },
      { id: "lead-my-2", name: "본인배정고객_2", phone: "010-4444-4444", slaDueAt: new Date().toISOString() },
    ];

    mockListUseQuery.mockReturnValue({
      data: { items: agentLeads, agentPendingCount: 2, hasMore: false, truncated: false },
      isLoading: false, isError: false, isFetching: false, refetch: vi.fn(),
    });

    render(<AdminInbox />);

    const branchBtn = screen.getByText("지점 전체 상담");
    fireEvent.click(branchBtn);

    expect(screen.getByText("미배정고객_1")).toBeDefined();
    expect(screen.getByText("미배정고객_2")).toBeDefined();
    expect(screen.getByText("본인배정고객_1")).toBeDefined();
    expect(screen.getByText("본인배정고객_2")).toBeDefined();
    expect(screen.queryByText("동료배정고객")).toBeNull();
  });

  it("더 보기 클릭 시 두 번째 fetch(cursor 포함) 호출 및 누적 렌더", async () => {
    const page1Lead = { id: "lead-p1", name: "1페이지_고객", phone: "010-1111-0001", slaDueAt: new Date().toISOString() };
    const page2Lead = { id: "lead-p2", name: "2페이지_고객", phone: "010-2222-0002", slaDueAt: new Date().toISOString() };

    mockListUseQuery.mockReturnValue({
      data: {
        items: [page1Lead],
        agentPendingCount: 0,
        hasMore: true,
        nextCursor: { updatedAt: "2026-10-22T10:00:00.000Z", id: "lead-p1" },
        truncated: false,
        scanCapped: false,
      },
      isLoading: false, isError: false, isFetching: false, refetch: vi.fn(),
    });

    mockListFetch.mockResolvedValue({
      items: [page2Lead],
      nextCursor: null,
      hasMore: false,
      scanCapped: false,
    });

    render(<AdminInbox />);

    fireEvent.click(screen.getByText("지점 전체 상담"));

    expect(screen.getByText("1페이지_고객")).toBeDefined();
    const loadMoreBtn = screen.getByRole("button", { name: /더 보기/i });
    expect(loadMoreBtn).toBeDefined();

    await act(async () => {
      fireEvent.click(loadMoreBtn);
    });

    expect(mockListFetch).toHaveBeenCalledWith(
      expect.objectContaining({
        cursor: { updatedAt: "2026-10-22T10:00:00.000Z", id: "lead-p1" },
      })
    );
    expect(screen.getByText("1페이지_고객")).toBeDefined();
    expect(screen.getByText("2페이지_고객")).toBeDefined();
  });

  it("필터 변경 시 누적 목록 초기화 및 첫 페이지 재요청", async () => {
    const page1Lead = { id: "lead-p1", name: "1페이지_고객", phone: "010-1111-0001", slaDueAt: new Date().toISOString() };
    const page2Lead = { id: "lead-p2", name: "2페이지_고객", phone: "010-2222-0002", slaDueAt: new Date().toISOString() };
    const inProgressLead = { id: "lead-prog", name: "진행중_고객", phone: "010-3333-0003", slaDueAt: new Date().toISOString() };

    mockListUseQuery.mockImplementation((input: any) => {
      if (input?.status === "in_progress") {
        return {
          data: { items: [inProgressLead], agentPendingCount: 0, hasMore: false },
          isLoading: false, isError: false, isFetching: false, refetch: vi.fn(),
        };
      }
      return {
        data: {
          items: [page1Lead],
          agentPendingCount: 0,
          hasMore: true,
          nextCursor: { updatedAt: "2026-10-22T10:00:00.000Z", id: "lead-p1" },
        },
        isLoading: false, isError: false, isFetching: false, refetch: vi.fn(),
      };
    });

    mockListFetch.mockResolvedValue({
      items: [page2Lead],
      nextCursor: null,
      hasMore: false,
      scanCapped: false,
    });

    render(<AdminInbox />);
    fireEvent.click(screen.getByText("지점 전체 상담"));

    const loadMoreBtn = screen.getByRole("button", { name: /더 보기/i });
    await act(async () => {
      fireEvent.click(loadMoreBtn);
    });
    expect(screen.getByText("2페이지_고객")).toBeDefined();

    const inProgressTab = screen.getByText("진행중");
    await act(async () => {
      fireEvent.click(inProgressTab);
    });

    expect(screen.getByText("진행중_고객")).toBeDefined();
    expect(screen.queryByText("2페이지_고객")).toBeNull();
  });
});
