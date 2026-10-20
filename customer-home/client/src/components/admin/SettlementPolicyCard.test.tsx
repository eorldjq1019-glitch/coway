/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import React from "react";
import { SettlementPolicyCard } from "./SettlementPolicyCard";

const mockSetModeMutate = vi.fn();
let mockStateData: any = { state: "not_started", productCategoryEnabled: false };
let mockHistoryData: any[] = [];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      settlementPolicy: {
        state: { invalidate: vi.fn() },
        history: { invalidate: vi.fn() },
      },
    }),
    settlementPolicy: {
      state: {
        useQuery: () => ({
          data: mockStateData,
        }),
      },
      history: {
        useQuery: () => ({
          data: mockHistoryData,
        }),
      },
      setMode: {
        useMutation: (opts?: any) => ({
          mutate: (input: any) => {
            mockSetModeMutate(input);
            opts?.onSuccess?.();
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

describe("SettlementPolicyCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStateData = { state: "not_started", productCategoryEnabled: false };
    mockHistoryData = [];
  });

  afterEach(() => {
    cleanup();
  });

  it("1. 기본 상태(not_started) 렌더링 및 '제품군 단가 시작' 버튼 비활성화 확인", () => {
    render(<SettlementPolicyCard />);

    expect(screen.getByText("정산 정책 원장")).toBeDefined();
    expect(screen.getByText("아직 시작 안 함: 기존 구간 방식으로 계산 중")).toBeDefined();

    const productCatBtn = screen.getByRole("button", { name: "제품군 단가 시작" }) as HTMLButtonElement;
    expect(productCatBtn.disabled).toBe(true);

    const switchBtn = screen.getByRole("button", { name: "정산 구간 방식으로 전환" }) as HTMLButtonElement;
    expect(switchBtn.disabled).toBe(false);

    expect(screen.getByText("변경 이력이 없습니다.")).toBeDefined();
  });

  it("2. '정산 구간 방식으로 전환' 클릭 시 사유 입력 창 노출 및 5자 미만 시 전환 비활성화", async () => {
    render(<SettlementPolicyCard />);

    const switchBtn = screen.getByRole("button", { name: "정산 구간 방식으로 전환" });
    fireEvent.click(switchBtn);

    expect(screen.getByText("정산 구간 방식으로 전환 확인")).toBeDefined();
    const input = screen.getByPlaceholderText("전환 사유를 5자 이상 입력하세요") as HTMLInputElement;
    const confirmBtn = screen.getByRole("button", { name: "전환하기" }) as HTMLButtonElement;

    expect(confirmBtn.disabled).toBe(true);

    // 4글자 입력
    fireEvent.change(input, { target: { value: "사유입력" } });
    expect(confirmBtn.disabled).toBe(true);

    // 5글자 이상 입력
    fireEvent.change(input, { target: { value: "사유 5글자 이상입니다" } });
    expect(confirmBtn.disabled).toBe(false);

    // 전환 실행
    fireEvent.click(confirmBtn);
    expect(mockSetModeMutate).toHaveBeenCalledWith({
      mode: "tier",
      reason: "사유 5글자 이상입니다",
    });
  });

  it("3. 변경 이력 표가 정상 렌더링됨", () => {
    mockHistoryData = [
      {
        version: 1,
        mode: "tier",
        effectiveAt: "2026-10-21T03:00:00.000Z",
        setBy: "super_admin_1",
        reason: "정산 구간 방식으로 변경",
      },
    ];

    render(<SettlementPolicyCard />);

    expect(screen.getByText("정산 구간")).toBeDefined();
    expect(screen.getByText("super_admin_1")).toBeDefined();
    expect(screen.getByText("정산 구간 방식으로 변경")).toBeDefined();
  });
});
