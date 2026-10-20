/** @vitest-environment jsdom */
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { RewardApproveDialog } from "./RewardApproveDialog";
import { REWARD_TEXT } from "@/lib/rewardTexts";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    reward: {
      approve: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
    },
    settlementPolicy: {
      state: {
        useQuery: () => ({
          data: { state: "not_started" },
          isLoading: false,
        }),
      },
    },
    products: {
      adminList: {
        useQuery: () => ({
          data: [],
          isLoading: false,
        }),
      },
    },
  },
}));

describe("RewardApproveDialog.intent: intakeIntent 라벨 검증", () => {
  afterEach(() => {
    cleanup();
  });

  it("purchase -> '구매 상담 문의' 문구 표시", () => {
    render(
      <RewardApproveDialog
        open={true}
        onOpenChange={vi.fn()}
        item={{
          consultationId: "consult-p1",
          intakeIntent: "purchase",
        }}
      />
    );

    expect(screen.getByText(REWARD_TEXT.intakeIntentLabel.purchase)).toBeDefined();
    expect(screen.getByText("구매 상담 문의")).toBeDefined();
  });

  it("intakeIntent 없음 -> '기록 없음' 문구 표시", () => {
    render(
      <RewardApproveDialog
        open={true}
        onOpenChange={vi.fn()}
        item={{
          consultationId: "consult-none",
          intakeIntent: null,
        }}
      />
    );

    expect(screen.getByText(REWARD_TEXT.intakeIntentLabel.none)).toBeDefined();
    expect(screen.getByText("기록 없음")).toBeDefined();
  });
});
