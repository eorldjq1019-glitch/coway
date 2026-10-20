/** @vitest-environment jsdom */
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { RewardApproveDialog } from "./RewardApproveDialog";
import { REWARD_TEXT } from "@/lib/rewardTexts";

const mockMutate = vi.fn();
let mockPolicyState = "not_started";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    reward: {
      approve: {
        useMutation: () => ({
          mutate: mockMutate,
          isPending: false,
        }),
      },
    },
    settlementPolicy: {
      state: {
        useQuery: () => ({
          data: { state: mockPolicyState },
          isLoading: false,
        }),
      },
    },
    products: {
      adminList: {
        useQuery: () => ({
          data: [
            { id: "p1", name: "아이콘 정수기", category: "정수기" },
            { id: "p2", name: "인덕션 레인지", category: "전기레인지" },
            { id: "p3", name: "룰루 비데", category: "비데" },
          ],
          isLoading: false,
        }),
      },
    },
  },
}));

describe("RewardApproveDialog.items (계약 상품 편집 및 전송 검증)", () => {
  afterEach(() => {
    cleanup();
    mockMutate.mockClear();
    mockPolicyState = "not_started";
  });

  it("1. 기본값이 견적 품목으로 채워져 표시된다", () => {
    render(
      <RewardApproveDialog
        open={true}
        onOpenChange={vi.fn()}
        item={{
          consultationId: "consult-101",
          rewardTrackRequested: "contract",
          quoteRevision: 3,
          quoteItems: [
            { productId: "p1", name: "아이콘 정수기", qty: 2 },
            { productId: "p2", name: "인덕션 레인지", qty: 1 },
          ],
        }}
      />
    );

    expect(screen.getByText("아이콘 정수기")).toBeDefined();
    expect(screen.getByText("인덕션 레인지")).toBeDefined();
    expect(screen.getByText("계약 상품 목록 (2건)")).toBeDefined();
    expect(
      screen.getByText("아직 기존 구간 방식으로 계산됩니다 — 계약 상품은 기록만 됩니다")
    ).toBeDefined();
  });

  it("2. 승인 클릭 시 contractItems와 quoteRevision이 페이로드에 포함되어 전송된다", () => {
    render(
      <RewardApproveDialog
        open={true}
        onOpenChange={vi.fn()}
        item={{
          consultationId: "consult-102",
          rewardTrackRequested: "referral",
          quoteRevision: 4,
          quoteItems: [
            { productId: "p1", name: "아이콘 정수기", qty: 1 },
          ],
        }}
      />
    );

    const approveButton = screen.getByText(REWARD_TEXT.approve);
    fireEvent.click(approveButton);

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        consultationId: "consult-102",
        track: "referral",
        quoteRevision: 4,
        contractItems: [{ productId: "p1", qty: 1 }],
      })
    );
  });

  it("3. 수량 변경 및 상품 삭제 후 승인 전송 검증", () => {
    render(
      <RewardApproveDialog
        open={true}
        onOpenChange={vi.fn()}
        item={{
          consultationId: "consult-103",
          rewardTrackRequested: "contract",
          quoteRevision: 1,
          quoteItems: [
            { productId: "p1", name: "아이콘 정수기", qty: 1 },
            { productId: "p2", name: "인덕션 레인지", qty: 1 },
          ],
        }}
      />
    );

    // p1 수량 증가
    const incButtons = screen.getAllByLabelText("수량 증가");
    fireEvent.click(incButtons[0]); // p1: 1 -> 2

    // p2 상품 삭제
    const delButtons = screen.getAllByLabelText("상품 삭제");
    fireEvent.click(delButtons[1]); // delete p2

    // 승인 실행
    const approveButton = screen.getByText(REWARD_TEXT.approve);
    fireEvent.click(approveButton);

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        consultationId: "consult-103",
        track: "contract",
        quoteRevision: 1,
        contractItems: [{ productId: "p1", qty: 2 }],
      })
    );
  });

  it("4. 정책이 product_category 일 때 안내 문구 변경 표시", () => {
    mockPolicyState = "product_category";

    render(
      <RewardApproveDialog
        open={true}
        onOpenChange={vi.fn()}
        item={{
          consultationId: "consult-104",
          quoteRevision: 1,
          quoteItems: [],
        }}
      />
    );

    expect(
      screen.getByText("제품군 단가 방식 적용 중 — 계약 상품 기준으로 단가가 고정됩니다")
    ).toBeDefined();
  });
});
