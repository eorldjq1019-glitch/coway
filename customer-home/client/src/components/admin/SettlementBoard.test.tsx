// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
for (const key of Object.getOwnPropertyNames(dom.window)) {
  if (!(key in globalThis)) (globalThis as any)[key] = (dom.window as any)[key];
}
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

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, fireEvent, within, cleanup } from "@testing-library/react";

vi.mock("@radix-ui/react-alert-dialog", async () => {
  const actual = await vi.importActual<any>("@radix-ui/react-alert-dialog");
  return {
    ...actual,
    Portal: ({ children }: any) => <div data-testid="alert-dialog-portal">{children}</div>,
  };
});

import { SettlementBoard } from "./SettlementBoard";

const screen = {
  getByText: (text: string | RegExp) => within(document.body).getByText(text),
  getAllByRole: (role: any, options?: any) => within(document.body).getAllByRole(role, options),
  getByRole: (role: any, options?: any) => within(document.body).getByRole(role, options),
  getByTestId: (id: string) => within(document.body).getByTestId(id),
};

const mockConfirmMutate = vi.fn();
const mockConfirmMutateAsync = vi.fn();
let mockQueryData: any = null;
let mockIsLoading = false;

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      partnerSettlement: { listForMonth: { invalidate: vi.fn() } },
    }),
    admin: {
      me: {
        useQuery: () => ({ data: { role: "president" } }),
      },
    },
    rewardSettlement: {
      setPartnerPaid: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    partnerSettlement: {
      listForMonth: {
        useQuery: () => ({ data: mockQueryData, isLoading: mockIsLoading, refetch: vi.fn() }),
      },
      close: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      confirm: {
        useMutation: (opts?: any) => ({
          mutate: (input: any) => {
            mockConfirmMutate(input);
            opts?.onSuccess?.({ success: true }, input);
          },
          mutateAsync: async (input: any) => {
            mockConfirmMutateAsync(input);
            opts?.onSuccess?.({ success: true }, input);
            return { success: true };
          },
          isPending: false,
        }),
      },
      markPaid: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
  },
}));

describe("SettlementBoard Component - Partner-Level Confirmation", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    mockQueryData = null;
    mockIsLoading = false;
  });

  it("1. tRPC mock이 파트너 2명을 반환하면 2개의 행이 렌더링되고 첫 행 '확정' 클릭 시 confirm.mutate가 partnerId를 전달한다", () => {
    mockQueryData = [
      { partnerId: "p1", name: "파트너1", cowaySellerCode: "CW0001", contracts: 5, gross: 600000, net: 580200 },
      { partnerId: "p2", name: "파트너2", cowaySellerCode: "CW0002", contracts: 3, gross: 360000, net: 348120 },
    ];
    mockIsLoading = false;

    // 고정 월은 prop 으로 주입한다 (프로덕션 코드에 테스트용 분기를 두지 않는다)
    render(<SettlementBoard initialYearMonth="2026-08" />);

    expect(screen.getByText("파트너1")).toBeDefined();
    expect(screen.getByText("파트너2")).toBeDefined();

    const buttons = screen.getAllByRole("button", { name: "확정" });
    expect(buttons).toHaveLength(2);

    const firstBtn = buttons[0];
    expect(firstBtn).toBeDefined();
    if (firstBtn) fireEvent.click(firstBtn);
    fireEvent.click(screen.getByTestId("confirm-action-ok"));

    expect(mockConfirmMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        yearMonth: "2026-08",
        partnerId: "p1",
      })
    );
    expect(typeof mockConfirmMutate.mock.calls[0]?.[0]?.idempotencyKey).toBe("string");
    expect(mockConfirmMutate.mock.calls[0]?.[0]?.idempotencyKey.length).toBeGreaterThan(0);
  });

  it("2. 로딩 중일 때 로딩 안내 문구가 표시된다", () => {
    mockQueryData = null;
    mockIsLoading = true;

    render(<SettlementBoard />);
    expect(screen.getByText("정산 내역을 불러오는 중입니다...")).toBeDefined();
  });

  it("3. 데이터가 비어있을 때 빈 상태 안내가 표시된다", () => {
    mockQueryData = [];
    mockIsLoading = false;

    render(<SettlementBoard />);
    expect(screen.getByText("정산 대상 파트너가 없습니다.")).toBeDefined();
  });

  it("4. 서버 confirmedAt이 있는 파트너는 '확정됨'으로 표시되고 버튼이 비활성화된다", () => {
    mockQueryData = [
      { partnerId: "p1", name: "파트너1", cowaySellerCode: "CW0001", contracts: 5, gross: 600000, net: 580200, confirmedAt: "2026-08-31T00:00:00.000Z" },
    ];
    render(<SettlementBoard />);
    const confirmedBtn = screen.getByRole("button", { name: "확정됨" });
    expect(confirmedBtn).toBeDefined();
    expect(confirmedBtn.getAttribute("disabled")).not.toBeNull();
  });
});
