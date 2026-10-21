/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import React from "react";
import { SettlementRangeExport } from "./SettlementRangeExport";

const mockMutate = vi.fn();
let mockIsPending = false;

const mockPrintCsvAsPdf = vi.fn();
vi.mock("@/lib/printCsvAsPdf", () => ({
  printCsvAsPdf: (...args: any[]) => mockPrintCsvAsPdf(...args),
}));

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

describe("SettlementRangeExport (PX1)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsPending = false;
    (globalThis as any).URL.createObjectURL = vi.fn(() => "blob:mock-url");
    (globalThis as any).URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    cleanup();
  });

  it("엑셀 받기 버튼을 누르면 확인 대화상자가 뜨고, 확인 클릭 시 mutate 1회 호출된다", async () => {
    render(<SettlementRangeExport />);

    const exportBtn = screen.getByRole("button", { name: /정산 내역 전체 받기/i });
    expect(exportBtn).toBeDefined();

    fireEvent.click(exportBtn);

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

    // onSuccess 시뮬레이션
    const callbacks = mockMutate.mock.calls[0][1];
    callbacks.onSuccess({ csvContent: "항목,금액\n기본급,1000", fileName: "settlement.csv" });

    expect((globalThis as any).URL.createObjectURL).toHaveBeenCalled();
    expect(mockPrintCsvAsPdf).not.toHaveBeenCalled();
  });

  it("PDF로 저장 버튼을 누르면 인쇄 확인 대화상자가 뜨고, 인쇄 클릭 시 mutate 1회 호출 후 printCsvAsPdf가 호출된다", async () => {
    render(<SettlementRangeExport />);

    const pdfBtn = screen.getByRole("button", { name: /PDF로 저장/i });
    expect(pdfBtn).toBeDefined();

    fireEvent.click(pdfBtn);

    const confirmBtn = await screen.findByRole("button", { name: "인쇄" });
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

    // onSuccess 시뮬레이션
    const callbacks = mockMutate.mock.calls[0][1];
    callbacks.onSuccess({ csvContent: "항목,금액\n기본급,2000\n합계,2000", fileName: "settlement.csv" });

    expect(mockPrintCsvAsPdf).toHaveBeenCalledTimes(1);
    expect(mockPrintCsvAsPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "정산 내역 전체",
        csvText: "항목,금액\n기본급,2000\n합계,2000",
      })
    );
    expect((globalThis as any).URL.createObjectURL).not.toHaveBeenCalled();
  });

  it("진행 중(isPending: true)에는 버튼이 비활성화되어 재클릭이 무시된다", () => {
    mockIsPending = true;
    render(<SettlementRangeExport />);

    const exportBtn = screen.getByRole("button", { name: /정산 내역 전체 받기/i });
    const pdfBtn = screen.getByRole("button", { name: /PDF로 저장/i });
    expect(exportBtn.hasAttribute("disabled")).toBe(true);
    expect(pdfBtn.hasAttribute("disabled")).toBe(true);

    fireEvent.click(exportBtn);
    fireEvent.click(pdfBtn);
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
    const pdfBtn = screen.getByRole("button", { name: /PDF로 저장/i });
    expect(exportBtn.hasAttribute("disabled")).toBe(true);
    expect(pdfBtn.hasAttribute("disabled")).toBe(true);
  });
});
