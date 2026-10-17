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
import { render, fireEvent, within, cleanup, waitFor } from "@testing-library/react";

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

const mockCloseMutate = vi.fn();
const mockConfirmMutate = vi.fn();
const mockConfirmMutateAsync = vi.fn();
const mockMarkPaidMutate = vi.fn();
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
        useMutation: (opts?: any) => ({
          mutate: (input: any) => {
            mockCloseMutate(input);
            opts?.onSuccess?.({ success: true }, input);
          },
          isPending: false,
        }),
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
        useMutation: (opts?: any) => ({
          mutate: (input: any) => {
            mockMarkPaidMutate(input);
            opts?.onSuccess?.({ success: true }, input);
          },
          isPending: false,
        }),
      },
    },
  },
}));

describe("SettlementBoard Confirm Flow", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    (dom.window as any).confirm = vi.fn(() => true);
    (globalThis as any).confirm = (dom.window as any).confirm;
    mockQueryData = null;
    mockIsLoading = false;
  });

  it("(a) 마감 버튼 클릭 → close.mutate 0회, 다이얼로그 확인(confirm-action-ok) 클릭 → 1회", () => {
    mockQueryData = {
      status: "open",
      items: [
        { partnerId: "p1", name: "파트너1", cowaySellerCode: "CW0001", contracts: 5, gross: 600000, net: 580200 },
      ],
    };
    render(<SettlementBoard initialYearMonth="2026-08" />);

    const closeBtn = screen.getByRole("button", { name: "settlement.closeMonthBtn" });
    fireEvent.click(closeBtn);
    expect(mockCloseMutate).toHaveBeenCalledTimes(0);

    const okBtn = screen.getByTestId("confirm-action-ok");
    fireEvent.click(okBtn);
    expect(mockCloseMutate).toHaveBeenCalledTimes(1);
    expect(mockCloseMutate).toHaveBeenCalledWith(
      expect.objectContaining({ yearMonth: "2026-08" })
    );
    expect(typeof mockCloseMutate.mock.calls[0]?.[0]?.idempotencyKey).toBe("string");
    expect(mockCloseMutate.mock.calls[0]?.[0]?.idempotencyKey.length).toBeGreaterThan(0);
  });

  it("(b) 줄별 확정 동일(partnerId 전달 단언)", () => {
    mockQueryData = {
      status: "closed",
      items: [
        { partnerId: "p1", name: "파트너1", cowaySellerCode: "CW0001", contracts: 5, gross: 600000, net: 580200 },
      ],
    };
    render(<SettlementBoard initialYearMonth="2026-08" />);

    const confirmBtn = screen.getByRole("button", { name: "확정" });
    fireEvent.click(confirmBtn);
    expect(mockConfirmMutate).toHaveBeenCalledTimes(0);

    const okBtn = screen.getByTestId("confirm-action-ok");
    fireEvent.click(okBtn);
    expect(mockConfirmMutate).toHaveBeenCalledTimes(1);
    expect(mockConfirmMutate).toHaveBeenCalledWith(
      expect.objectContaining({ yearMonth: "2026-08", partnerId: "p1" })
    );
    expect(typeof mockConfirmMutate.mock.calls[0]?.[0]?.idempotencyKey).toBe("string");
    expect(mockConfirmMutate.mock.calls[0]?.[0]?.idempotencyKey.length).toBeGreaterThan(0);
  });

  it("(c) 지급 완료 동일", () => {
    mockQueryData = {
      status: "confirmed",
      items: [
        { partnerId: "p1", name: "파트너1", cowaySellerCode: "CW0001", contracts: 5, gross: 600000, net: 580200, confirmedAt: "2026-08-31" },
      ],
    };
    render(<SettlementBoard initialYearMonth="2026-08" />);

    const markPaidBtn = screen.getByRole("button", { name: "남은 회원 모두 지급 완료" });
    fireEvent.click(markPaidBtn);
    expect(mockMarkPaidMutate).toHaveBeenCalledTimes(0);

    const okBtn = screen.getByTestId("confirm-action-ok");
    fireEvent.click(okBtn);
    expect(mockMarkPaidMutate).toHaveBeenCalledTimes(1);
    expect(mockMarkPaidMutate).toHaveBeenCalledWith(
      expect.objectContaining({ yearMonth: "2026-08" })
    );
    expect(typeof mockMarkPaidMutate.mock.calls[0]?.[0]?.idempotencyKey).toBe("string");
    expect(mockMarkPaidMutate.mock.calls[0]?.[0]?.idempotencyKey.length).toBeGreaterThan(0);
  });

  it("(d) 전체 확정: 미확정 2명·미매핑 0명 → 파트너별 mutateAsync 2회 후 { yearMonth }(partnerId 없음) 1회", async () => {
    mockQueryData = {
      status: "closed",
      items: [
        { partnerId: "p1", name: "파트너1", cowaySellerCode: "CW0001", contracts: 5, gross: 600000, net: 580200 },
        { partnerId: "p2", name: "파트너2", cowaySellerCode: "CW0002", contracts: 3, gross: 360000, net: 348120 },
      ],
    };
    render(<SettlementBoard initialYearMonth="2026-08" />);

    const confirmAllBtn = screen.getByRole("button", { name: "전체 확정" });
    fireEvent.click(confirmAllBtn);

    await waitFor(() => {
      expect(mockConfirmMutateAsync).toHaveBeenCalledTimes(3);
    });
    expect(mockConfirmMutateAsync).toHaveBeenNthCalledWith(1, expect.objectContaining({ yearMonth: "2026-08", partnerId: "p1" }));
    expect(typeof mockConfirmMutateAsync.mock.calls[0]?.[0]?.idempotencyKey).toBe("string");
    expect(mockConfirmMutateAsync.mock.calls[0]?.[0]?.idempotencyKey.length).toBeGreaterThan(0);
    expect(mockConfirmMutateAsync).toHaveBeenNthCalledWith(2, expect.objectContaining({ yearMonth: "2026-08", partnerId: "p2" }));
    expect(typeof mockConfirmMutateAsync.mock.calls[1]?.[0]?.idempotencyKey).toBe("string");
    expect(mockConfirmMutateAsync.mock.calls[1]?.[0]?.idempotencyKey.length).toBeGreaterThan(0);
    expect(mockConfirmMutateAsync).toHaveBeenNthCalledWith(3, expect.objectContaining({ yearMonth: "2026-08" }));
    expect(typeof mockConfirmMutateAsync.mock.calls[2]?.[0]?.idempotencyKey).toBe("string");
    expect(mockConfirmMutateAsync.mock.calls[2]?.[0]?.idempotencyKey.length).toBeGreaterThan(0);
  });

  it("(e) 미매핑이어도 전체 확정 진행(본사 실적은 참고용) → 파트너별 2회 + 월 1회", async () => {
    mockQueryData = {
      status: "closed",
      items: [
        { partnerId: "p1", name: "파트너1", cowaySellerCode: "CW0001", contracts: 5, gross: 600000, net: 580200 },
        { partnerId: "p2", name: "파트너2", contracts: 3, gross: 360000, net: 348120, unmapped: true },
      ],
    };
    render(<SettlementBoard initialYearMonth="2026-08" />);

    const confirmAllBtn = screen.getByRole("button", { name: "전체 확정" });
    fireEvent.click(confirmAllBtn);

    await waitFor(() => {
      expect(mockConfirmMutateAsync).toHaveBeenCalledTimes(3);
    });
    expect(mockConfirmMutateAsync).toHaveBeenNthCalledWith(1, expect.objectContaining({ yearMonth: "2026-08", partnerId: "p1" }));
    expect(typeof mockConfirmMutateAsync.mock.calls[0]?.[0]?.idempotencyKey).toBe("string");
    expect(mockConfirmMutateAsync.mock.calls[0]?.[0]?.idempotencyKey.length).toBeGreaterThan(0);
    expect(mockConfirmMutateAsync).toHaveBeenNthCalledWith(2, expect.objectContaining({ yearMonth: "2026-08", partnerId: "p2" }));
    expect(typeof mockConfirmMutateAsync.mock.calls[1]?.[0]?.idempotencyKey).toBe("string");
    expect(mockConfirmMutateAsync.mock.calls[1]?.[0]?.idempotencyKey.length).toBeGreaterThan(0);
    expect(mockConfirmMutateAsync).toHaveBeenNthCalledWith(3, expect.objectContaining({ yearMonth: "2026-08" }));
    expect(typeof mockConfirmMutateAsync.mock.calls[2]?.[0]?.idempotencyKey).toBe("string");
    expect(mockConfirmMutateAsync.mock.calls[2]?.[0]?.idempotencyKey.length).toBeGreaterThan(0);
  });
});
