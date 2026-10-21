/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { SettlementRangeExport } from "./SettlementRangeExport";

const mockMutate = vi.fn();
let mockIsPending = false;

vi.mock("@/lib/trpc", () => ({
  trpc: {
    settlementExport: {
      exportRange: {
        useMutation: () => ({
          mutate: mockMutate,
          isPending: mockIsPending,
        }),
      },
    },
  },
}));

describe("SettlementRangeExport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsPending = false;
  });

  afterEach(() => {
    cleanup();
  });

  it("버튼을 누르면 확인 대화상자가 뜨고, 확인 클릭 시 mutate 1회 호출된다", async () => {
    render(<SettlementRangeExport />);

    const exportBtn = screen.getByRole("button", { name: /정산 내역 전체 받기/i });
    expect(exportBtn).toBeDefined();

    fireEvent.click(exportBtn);

    // Confirm dialog should be open
    const confirmBtn = await screen.findByRole("button", { name: "다운로드" });
    expect(confirmBtn).toBeDefined();

    fireEvent.click(confirmBtn);

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        fromYm: expect.any(String),
        toYm: expect.any(String),
      }),
      expect.any(Object)
    );
  });

  it("진행 중(isPending: true)에는 버튼이 비활성화되어 재클릭이 무시된다", () => {
    mockIsPending = true;
    render(<SettlementRangeExport />);

    const exportBtn = screen.getByRole("button", { name: /정산 내역 전체 받기/i });
    expect(exportBtn.hasAttribute("disabled")).toBe(true);

    fireEvent.click(exportBtn);
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it("시작월이 종료월보다 크면 에러 문구가 표시되고 버튼이 비활성화된다", () => {
    render(<SettlementRangeExport />);

    const fromInput = screen.getByLabelText("시작 월");
    const toInput = screen.getByLabelText("종료 월");

    fireEvent.change(fromInput, { target: { value: "2026-10" } });
    fireEvent.change(toInput, { target: { value: "2026-05" } });

    expect(screen.getByText("시작월이 종료월보다 클 수 없습니다.")).toBeDefined();
    const exportBtn = screen.getByRole("button", { name: /정산 내역 전체 받기/i });
    expect(exportBtn.hasAttribute("disabled")).toBe(true);
  });
});
