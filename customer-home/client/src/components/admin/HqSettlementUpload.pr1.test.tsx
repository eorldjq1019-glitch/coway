/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import React from "react";
(globalThis as any).React = React;

import { HqConfirmButton } from "./HqConfirmButton";

const { mutateMock, meQueryMock } = vi.hoisted(() => ({
  mutateMock: vi.fn(),
  meQueryMock: vi.fn(),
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
        useQuery: () => ({ data: { onlyHqCount: 0, onlyOursCount: 0 }, isLoading: false }),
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

describe("PL-PR1: HqConfirmButton (대사 확정 버튼)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("팀장(manager) 화면엔 버튼 없음 (렌더되지 않음)", () => {
    meQueryMock.mockReturnValue({
      data: { role: "manager" },
      isLoading: false,
    });

    render(<HqConfirmButton yearMonth="2026-10" />);
    expect(screen.queryByRole("button", { name: /이 달 정산 확정/ })).toBeNull();
  });

  it("대표(president) 화면엔 버튼 렌더됨", () => {
    meQueryMock.mockReturnValue({
      data: { role: "president" },
      isLoading: false,
    });

    render(<HqConfirmButton yearMonth="2026-10" />);
    expect(screen.getByRole("button", { name: /이 달 정산 확정/ })).toBeDefined();
  });

  it("확인 취소(window.confirm = false) 시 mutation 호출 0건", () => {
    meQueryMock.mockReturnValue({
      data: { role: "president" },
      isLoading: false,
    });
    vi.spyOn(window, "confirm").mockReturnValue(false);

    render(<HqConfirmButton yearMonth="2026-10" />);
    const btn = screen.getByRole("button", { name: /이 달 정산 확정/ });
    fireEvent.click(btn);

    expect(window.confirm).toHaveBeenCalledWith("확정하면 이 달 지급 대상이 고정됩니다");
    expect(mutateMock).not.toHaveBeenCalled();
  });

  it("확인 승인 시 confirmHq 호출 및 두 번 눌러도 같은 idempotencyKey 유지", () => {
    meQueryMock.mockReturnValue({
      data: { role: "president" },
      isLoading: false,
    });
    vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<HqConfirmButton yearMonth="2026-10" />);
    const btn = screen.getByRole("button", { name: /이 달 정산 확정/ });

    fireEvent.click(btn);
    expect(mutateMock).toHaveBeenCalledTimes(1);
    const firstCallArgs = mutateMock.mock.calls[0][0];
    expect(firstCallArgs.yearMonth).toBe("2026-10");
    expect(typeof firstCallArgs.idempotencyKey).toBe("string");
    expect(firstCallArgs.idempotencyKey.length).toBeGreaterThan(0);

    // 두 번째 클릭 시도 시 동일한 idempotencyKey 사용 여부 확인
    fireEvent.click(btn);
    expect(mutateMock).toHaveBeenCalledTimes(2);
    const secondCallArgs = mutateMock.mock.calls[1][0];
    expect(secondCallArgs.idempotencyKey).toBe(firstCallArgs.idempotencyKey);
  });
});
