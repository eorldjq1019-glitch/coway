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

const mockBranchLead = { id: "lead-branch", name: "이순신_지점미배정", phone: "010-3333-4444", slaDueAt: new Date().toISOString() };
const mockUnassignedLead = { id: "lead-hq", name: "을지문덕_본사미배정", phone: "010-7777-8888", slaDueAt: new Date().toISOString() };

const mockListUseQuery = vi.fn();
let mockMeRole: string = "agent";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    admin: {
      me: {
        useQuery: () => ({ data: { role: mockMeRole }, isLoading: false, isError: false }),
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

describe("AdminInbox — 미배정 탭 역할별 권한 (AdminInbox.president.test.tsx)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListUseQuery.mockImplementation((input: any, opts?: any) => {
      if (opts?.enabled === false) {
        return { data: undefined, isLoading: false, isError: false, isFetching: false, refetch: vi.fn() };
      }
      if (input?.scope === "branch" && input?.status === "unassigned") {
        return {
          data: { items: [mockBranchLead], agentPendingCount: 0 },
          isLoading: false, isError: false, isFetching: false, refetch: vi.fn(),
        };
      }
      if (input?.scope === "unassigned") {
        return {
          data: { items: [mockUnassignedLead], agentPendingCount: 0 },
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

  it("(a) 역할 agent · 미배정 탭 → {scope:'unassigned'} 쿼리가 enabled:false 로 호출, 지점 미배정 항목은 렌더, 오류 문구 없음", () => {
    mockMeRole = "agent";
    render(<AdminInbox />);

    fireEvent.click(screen.getByText("미배정"));

    expect(mockListUseQuery).toHaveBeenCalledWith(
      { scope: "branch", status: "unassigned" },
      expect.any(Object)
    );
    expect(mockListUseQuery).toHaveBeenCalledWith(
      { scope: "unassigned" },
      expect.objectContaining({ enabled: false })
    );

    expect(screen.getByText("이순신_지점미배정")).toBeDefined();
    expect(screen.queryByText("을지문덕_본사미배정")).toBeNull();
    expect(screen.queryByText("리드 목록을 불러오지 못했습니다.")).toBeNull();
  });

  it("(b) 역할 president · 미배정 탭 → {scope:'unassigned'} 가 enabled:true", () => {
    mockMeRole = "president";
    render(<AdminInbox />);

    fireEvent.click(screen.getByText("미배정"));

    expect(mockListUseQuery).toHaveBeenCalledWith(
      { scope: "unassigned" },
      expect.objectContaining({ enabled: true })
    );
    expect(screen.getByText("이순신_지점미배정")).toBeDefined();
    expect(screen.getByText("을지문덕_본사미배정")).toBeDefined();
  });
});
