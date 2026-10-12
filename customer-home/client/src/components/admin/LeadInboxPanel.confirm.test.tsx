// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
for (const key of Object.getOwnPropertyNames(dom.window)) {
  if (!(key in globalThis)) {
    (globalThis as any)[key] = (dom.window as any)[key];
  }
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

const mockCancelMutate = vi.fn();
const mockDeletionMutate = vi.fn();

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({ t: (k: string) => k }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ leadInbox: { list: { invalidate: vi.fn() } } }),
    leadInbox: {
      processCancel: {
        useMutation: (opts?: any) => ({
          mutate: (input: any) => {
            mockCancelMutate(input);
            opts?.onSuccess?.({ success: true }, input);
          },
          isPending: false,
        }),
      },
      processDeletion: {
        useMutation: (opts?: any) => ({
          mutate: (input: any) => {
            mockDeletionMutate(input);
            opts?.onSuccess?.({ success: true, preserved: false }, input);
          },
          isPending: false,
        }),
      },
    },
  },
}));

import { LeadInboxPanel } from "./LeadInboxPanel";

const screen = {
  getByText: (text: string | RegExp) => within(document.body).getByText(text),
  getByRole: (role: any, options?: any) => within(document.body).getByRole(role, options),
  getByTestId: (id: string) => within(document.body).getByTestId(id),
};

describe("LeadInboxPanel Confirm Flow", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("취소 확정 클릭만 → mutate 0회, 확인 → 1회", () => {
    const lead = {
      id: "lead-cancel-1",
      name: "홍길동",
      phone: "010-1234-5678",
      source: "agent",
      status: "cancel_requested",
    };
    render(<LeadInboxPanel lead={lead} />);

    const cancelBtn = screen.getByRole("button", { name: /inbox.confirmCancel/ });
    fireEvent.click(cancelBtn);
    expect(mockCancelMutate).toHaveBeenCalledTimes(0);

    const okBtn = screen.getByTestId("confirm-action-ok");
    fireEvent.click(okBtn);
    expect(mockCancelMutate).toHaveBeenCalledTimes(1);
    expect(mockCancelMutate).toHaveBeenCalledWith({ id: "lead-cancel-1" });
  });

  it("파기 클릭만 → mutate 0회, 확인 → 1회", () => {
    const lead = {
      id: "lead-del-1",
      name: "김철수",
      phone: "010-9876-5432",
      source: "agent",
      deletionRequestedAt: new Date().toISOString(),
    };
    render(<LeadInboxPanel lead={lead} />);

    const destroyBtn = screen.getByRole("button", { name: /inbox.destroyMask/ });
    fireEvent.click(destroyBtn);
    expect(mockDeletionMutate).toHaveBeenCalledTimes(0);

    const okBtn = screen.getByTestId("confirm-action-ok");
    fireEvent.click(okBtn);
    expect(mockDeletionMutate).toHaveBeenCalledTimes(1);
    expect(mockDeletionMutate).toHaveBeenCalledWith({ id: "lead-del-1" });
  });
});
