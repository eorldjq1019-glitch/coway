/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import React from "react";
(globalThis as any).React = React;

import { HqConfirmButton } from "./HqConfirmButton";

const { mutateMock, meQueryMock, hqReconQueryMock } = vi.hoisted(() => ({
  mutateMock: vi.fn(),
  meQueryMock: vi.fn(),
  hqReconQueryMock: vi.fn(),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    admin: {
      me: {
        useQuery: () => meQueryMock(),
      },
    },
    partnerSettlement: {
      hqReconciliation: {
        useQuery: (...args: any[]) => hqReconQueryMock(...args),
      },
      confirmHq: {
        useMutation: () => ({
          mutate: mutateMock,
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

describe("sjf3.hqConfirmAck: 미일치 건 확인 후 확정 UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    meQueryMock.mockReturnValue({
      data: { role: "president" },
      isLoading: false,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("미일치 0건이면 체크박스 없고 버튼 바로 활성화", () => {
    hqReconQueryMock.mockReturnValue({
      data: {
        onlyHqCount: 0,
        onlyOursCount: 0,
      },
      isLoading: false,
    });

    render(<HqConfirmButton yearMonth="2026-10" />);

    expect(screen.queryByText(/미일치 건을 확인했습니다/)).toBeNull();
    const btn = screen.getByRole("button", { name: /이 달 정산 확정/ });
    expect(btn.hasAttribute("disabled")).toBe(false);
  });

  it("미일치 건이 있으면 문구와 체크박스가 보이고, 체크 전에는 확정 버튼 disabled", () => {
    hqReconQueryMock.mockReturnValue({
      data: {
        onlyHqCount: 3,
        onlyOursCount: 1,
      },
      isLoading: false,
    });

    render(<HqConfirmButton yearMonth="2026-10" />);

    expect(screen.getByText(/본사에만 3건 · 우리에만 1건/)).toBeDefined();
    const checkbox = screen.getByLabelText(/미일치 건을 확인했습니다/) as HTMLInputElement;
    expect(checkbox).toBeDefined();
    expect(checkbox.checked).toBe(false);

    const btn = screen.getByRole("button", { name: /이 달 정산 확정/ });
    expect(btn.hasAttribute("disabled")).toBe(true);

    // 체크 후 활성화
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(true);
    expect(btn.hasAttribute("disabled")).toBe(false);

    // 클릭 시 mutation 호출 인자에 acknowledgeMismatch: true 포함
    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(btn);

    expect(mutateMock).toHaveBeenCalledTimes(1);
    expect(mutateMock.mock.calls[0][0]).toMatchObject({
      yearMonth: "2026-10",
      acknowledgeMismatch: true,
    });
  });
});
