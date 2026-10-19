/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import React from "react";
(globalThis as any).React = React;
import { AdminCustomerQuickSearch } from "./AdminCustomerQuickSearch";
import { CUSTOMER_SEARCH_TEXTS } from "@/lib/customerSearchTexts";

const mockSearchLeadsQuery = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    leadSearch: {
      searchLeads: {
        useQuery: (input: any, opts: any) => mockSearchLeadsQuery(input, opts),
      },
    },
    adminOps: {
      leadDetail: {
        useQuery: () => ({ data: null, isLoading: false }),
      },
    },
    admin: {
      me: {
        useQuery: () => ({ data: { role: "admin", openId: "test-admin" } }),
      },
    },
  },
}));

vi.mock("./AdminLeadDetailDrawer", () => ({
  AdminLeadDetailDrawer: (props: any) => (
    <div data-testid="lead-drawer" data-consultation-id={props.consultation?.id}>
      {props.consultation?.customerName}
    </div>
  ),
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({ t: (k: string) => k }),
}));

vi.mock("./usePiiVisibilityGuard", () => ({
  usePiiVisibilityGuard: vi.fn(),
}));

describe("AdminCustomerQuickSearch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchLeadsQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("1자 입력 시 쿼리 비활성 및 안내 문구 표시", () => {
    render(<AdminCustomerQuickSearch />);
    const input = screen.getByPlaceholderText(CUSTOMER_SEARCH_TEXTS.placeholder);
    const searchBtn = screen.getByRole("button", { name: CUSTOMER_SEARCH_TEXTS.searchBtn });

    fireEvent.change(input, { target: { value: "홍" } });
    fireEvent.click(searchBtn);

    expect(mockSearchLeadsQuery).toHaveBeenLastCalledWith(
      { q: "", limit: 20 },
      { enabled: false }
    );
    expect(screen.getByText(CUSTOMER_SEARCH_TEXTS.minCharsNotice)).toBeTruthy();
  });

  it("제출 시 q 전달 및 limit 20 적용", () => {
    mockSearchLeadsQuery.mockReturnValue({
      data: { items: [], truncated: false },
      isLoading: false,
    });

    render(<AdminCustomerQuickSearch />);
    const input = screen.getByPlaceholderText(CUSTOMER_SEARCH_TEXTS.placeholder);

    fireEvent.change(input, { target: { value: "홍길동" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

    expect(mockSearchLeadsQuery).toHaveBeenCalledWith(
      { q: "홍길동", limit: 20 },
      { enabled: true }
    );
  });

  it("0건 안내 문구 및 4자리 숫자 입력 시 힌트 표시", () => {
    mockSearchLeadsQuery.mockReturnValue({
      data: { items: [], truncated: false },
      isLoading: false,
    });

    render(<AdminCustomerQuickSearch />);
    const input = screen.getByPlaceholderText(CUSTOMER_SEARCH_TEXTS.placeholder);
    const searchBtn = screen.getByRole("button", { name: CUSTOMER_SEARCH_TEXTS.searchBtn });

    // 4자리 숫자 검색
    fireEvent.change(input, { target: { value: "1234" } });
    fireEvent.click(searchBtn);

    expect(screen.getByText(CUSTOMER_SEARCH_TEXTS.noResults)).toBeTruthy();
    expect(screen.getByText(CUSTOMER_SEARCH_TEXTS.last4DigitsNotice)).toBeTruthy();

    // 4자리가 아닌 일반 텍스트 검색 (힌트 미표시)
    fireEvent.change(input, { target: { value: "홍길동" } });
    fireEvent.click(searchBtn);

    expect(screen.getByText(CUSTOMER_SEARCH_TEXTS.noResults)).toBeTruthy();
    expect(screen.queryByText(CUSTOMER_SEARCH_TEXTS.last4DigitsNotice)).toBeNull();
  });

  it("결과 클릭 시 상세 열림 콜백 1회 호출 및 드로어 표시", () => {
    const mockLead = {
      id: "lead-101",
      customerName: "홍*동",
      name: "홍*동",
      phone: "010-****-1234",
      createdAt: "2026-10-19T09:00:00Z",
      leadStage: "new",
    };

    mockSearchLeadsQuery.mockReturnValue({
      data: { items: [mockLead], truncated: false },
      isLoading: false,
    });

    const onSelectLead = vi.fn();
    render(<AdminCustomerQuickSearch onSelectLead={onSelectLead} />);

    const input = screen.getByPlaceholderText(CUSTOMER_SEARCH_TEXTS.placeholder);
    const searchBtn = screen.getByRole("button", { name: CUSTOMER_SEARCH_TEXTS.searchBtn });

    fireEvent.change(input, { target: { value: "홍길동" } });
    fireEvent.click(searchBtn);

    const leadRow = screen.getByTestId("lead-row-lead-101");
    expect(leadRow).toBeTruthy();

    fireEvent.click(leadRow);
    expect(onSelectLead).toHaveBeenCalledTimes(1);
    expect(onSelectLead).toHaveBeenCalledWith(mockLead);
    expect(screen.getByTestId("lead-drawer")).toBeTruthy();
    expect(screen.getByTestId("lead-drawer").getAttribute("data-consultation-id")).toBe("lead-101");
  });
});
