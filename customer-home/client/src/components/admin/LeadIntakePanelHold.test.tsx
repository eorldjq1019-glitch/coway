// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
for (const k of ["window", "document", "HTMLElement", "Element", "Node", "Event", "CustomEvent", "MouseEvent", "PointerEvent", "KeyboardEvent", "HTMLButtonElement"]) {
  (globalThis as any)[k] = (dom.window as any)[k];
}

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup, fireEvent, act } from "@testing-library/react";
import { LeadIntakePanel } from "./LeadIntakePanel";

let mutateAsyncMock = vi.fn().mockResolvedValue({ plainText: "950101-1234567" });
let logCopyMutateMock = vi.fn();

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, opts?: any) => opts?.defaultValue || key,
  }),
}));
vi.mock("@radix-ui/react-alert-dialog", async () => {
  const R = await import("react");
  const Ctx = R.createContext(false);
  const el = (tag: string) => ({ children, asChild, forceMount, ...p }: any) => R.createElement(tag, p, children);
  return {
    Root: ({ open, children }: any) => <Ctx.Provider value={!!open}>{children}</Ctx.Provider>,
    Portal: ({ children }: any) => <>{children}</>,
    Overlay: () => null,
    Content: ({ children }: any) => (R.useContext(Ctx) ? <div role="alertdialog">{children}</div> : null),
    Title: el("h2"), Description: el("p"), Cancel: el("button"), Action: el("button"),
  };
});

const mockPacket = {
  consultationId: "cons-test-1",
  isReady: true,
  missingKeys: [],
  schemaVersion: "2.1",
  hqOrderedFields: [
    {
      field: { key: "rrn", hqOrder: 1, label: "주민등록번호", type: "sensitive" },
      value: "950101-1234567",
    },
  ],
};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      intake: {
        getPacketByConsultationId: { invalidate: vi.fn() },
      },
    }),
    intake: {
      getPacketByConsultationId: {
        useQuery: () => ({ data: mockPacket, isLoading: false }),
      },
      getSensitiveRetentionDays: {
        useQuery: () => ({ data: { days: 60 } }),
      },
      revealSensitive: {
        useMutation: (opts?: any) => ({
          mutateAsync: async (args: any) => {
            const res = await mutateAsyncMock(args);
            opts?.onSuccess?.(res);
            return res;
          },
        }),
      },
      logSensitiveCopy: {
        useMutation: () => ({
          mutate: logCopyMutateMock,
        }),
      },
      submitToHq: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      confirmHqTransferred: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      updateHqStage: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
  },
}));

describe("LeadIntakePanel Hold-to-reveal (HOTFIX14)", () => {
  beforeEach(() => {
    cleanup();
    document.body.innerHTML = "<div id='root'></div>";
    vi.clearAllMocks();
    vi.useFakeTimers();
    (navigator as any).clipboard = { writeText: vi.fn() };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("초기에는 주민등록번호가 마스킹(****-****-4567)되어 노출된다", () => {
    const { container } = render(<LeadIntakePanel consultationId="cons-test-1" />);
    const valEl = container.querySelector(".lead-intake-field-val");
    expect(valEl?.textContent).toBe("****-****-4567");
  });

  it("onPointerDown 누르는 동안 원문 노출, onPointerUp 시 즉시 다시 마스킹된다", async () => {
    const { container, getByTestId } = render(<LeadIntakePanel consultationId="cons-test-1" />);
    const holdBtn = getByTestId("pii-hold-reveal-btn");
    expect(holdBtn).toBeDefined();

    await act(async () => {
      fireEvent.pointerDown(holdBtn);
    });

    expect(mutateAsyncMock).toHaveBeenCalledWith({ consultationId: "cons-test-1" });
    const valEl = container.querySelector(".lead-intake-field-val");
    expect(valEl?.textContent).toBe("950101-1234567");

    act(() => {
      fireEvent.pointerUp(holdBtn);
    });
    expect(valEl?.textContent).toBe("****-****-4567");
  });

  it("누른 상태가 유지되더라도 10초가 지나면 자동으로 다시 마스킹된다", async () => {
    const { container, getByTestId } = render(<LeadIntakePanel consultationId="cons-test-1" />);
    const holdBtn = getByTestId("pii-hold-reveal-btn");

    await act(async () => {
      fireEvent.pointerDown(holdBtn);
    });
    const valEl = container.querySelector(".lead-intake-field-val");
    expect(valEl?.textContent).toBe("950101-1234567");

    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(valEl?.textContent).toBe("****-****-4567");
  });

  it("본사 홈페이지 입력용 복사 시 logSensitiveCopy 감사로그가 전송된다", async () => {
    const { getByText } = render(<LeadIntakePanel consultationId="cons-test-1" />);
    const copyHqBtn = getByText("홈페이지 양식용 복사");

    await act(async () => {
      fireEvent.click(copyHqBtn);
    });
    await act(async () => { fireEvent.click(document.querySelector('[data-testid="confirm-action-ok"]') as HTMLElement); });

    expect(logCopyMutateMock).toHaveBeenCalledWith({ consultationId: "cons-test-1" });
  });

  it("mutation이 pointerup 이후 resolve하는 지연 케이스에서 손을 뗀 후 원문이 표시되지 않는다", async () => {
    let resolveDelayed!: (v: any) => void;
    mutateAsyncMock.mockImplementationOnce(() => new Promise((res) => { resolveDelayed = res; }));
    const { container, getByTestId } = render(<LeadIntakePanel consultationId="cons-test-delayed" />);
    const holdBtn = getByTestId("pii-hold-reveal-btn");

    act(() => { fireEvent.pointerDown(holdBtn); });
    act(() => { fireEvent.pointerUp(holdBtn); });
    await act(async () => { resolveDelayed({ plainText: "950101-1234567" }); });

    const valEl = container.querySelector(".lead-intake-field-val");
    expect(valEl?.textContent).toBe("****-****-4567");
  });
});
