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
import { render, fireEvent, cleanup } from "@testing-library/react";

vi.mock("@radix-ui/react-alert-dialog", async () => {
  const actual = await vi.importActual<any>("@radix-ui/react-alert-dialog");
  return {
    ...actual,
    Portal: ({ children }: any) => <div data-testid="alert-dialog-portal">{children}</div>,
  };
});

const mockMutate = vi.fn();
const mockInvalidateConsultationRequests = vi.fn();
const mockInvalidateLeadInboxList = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      adminOps: {
        consultationRequests: { invalidate: mockInvalidateConsultationRequests },
      },
      leadInbox: {
        list: { invalidate: mockInvalidateLeadInboxList },
      },
    }),
    leadInbox: {
      updateStage: {
        useMutation: (opts?: any) => ({
          mutate: (vars: any) => {
            mockMutate(vars);
            opts?.onSuccess?.({ success: true }, vars);
          },
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

import { LeadStageControl } from "./LeadStageControl";

describe("LeadStageControl", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("(a) currentStage 'consulting' -> has quote_sent, won, lost buttons, no installed button", () => {
    const { getByTestId, queryByTestId } = render(
      <LeadStageControl consultationId="lead-123" currentStage="consulting" />
    );

    expect(getByTestId("stage-btn-quote_sent")).toBeDefined();
    expect(getByTestId("stage-btn-won")).toBeDefined();
    expect(getByTestId("stage-btn-lost")).toBeDefined();
    expect(queryByTestId("stage-btn-installed")).toBeNull();
  });

  it("(b) click stage-btn-quote_sent -> updateStage.mutate called once with { id, stage: 'quote_sent' } without dialog", () => {
    const { getByTestId, queryByTestId } = render(
      <LeadStageControl consultationId="lead-123" currentStage="consulting" />
    );

    fireEvent.click(getByTestId("stage-btn-quote_sent"));
    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith({ id: "lead-123", stage: "quote_sent" });
    expect(queryByTestId("confirm-action-ok")).toBeNull();
  });

  it("(c) click stage-btn-won only -> mutate 0 calls, click confirm-action-ok -> mutate called with won 1 time", () => {
    const { getByTestId } = render(
      <LeadStageControl consultationId="lead-123" currentStage="consulting" />
    );

    fireEvent.click(getByTestId("stage-btn-won"));
    expect(mockMutate).toHaveBeenCalledTimes(0);

    const okButton = getByTestId("confirm-action-ok");
    expect(okButton).toBeDefined();

    fireEvent.click(okButton);
    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith({ id: "lead-123", stage: "won" });
  });

  it("(d) currentStage null -> treated as 'new' and has stage-btn-qualified", () => {
    const { getByTestId } = render(
      <LeadStageControl consultationId="lead-123" currentStage={null} />
    );

    expect(getByTestId("stage-btn-qualified")).toBeDefined();
  });

  it("(e) currentStage 'weird_old' -> has fallback stage-btn-won", () => {
    const { getByTestId } = render(
      <LeadStageControl consultationId="lead-123" currentStage="weird_old" />
    );

    expect(getByTestId("stage-btn-won")).toBeDefined();
    expect(getByTestId("stage-btn-new")).toBeDefined();
    expect(getByTestId("stage-btn-consulting")).toBeDefined();
    expect(getByTestId("stage-btn-lost")).toBeDefined();
  });
});
