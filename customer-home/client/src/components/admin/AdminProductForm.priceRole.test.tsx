/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import React from "react";
(globalThis as any).React = React;

const { trpcMock } = vi.hoisted(() => {
  const createRecursiveMock = (): any => {
    return new Proxy(() => {}, {
      get: (_target, prop) => {
        if (prop === "useQuery") return () => ({ data: undefined, isLoading: false });
        if (prop === "useMutation") return () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false });
        return createRecursiveMock();
      },
      apply: () => ({}),
    });
  };
  return { trpcMock: createRecursiveMock() };
});

vi.mock("@/lib/trpc", () => ({
  trpc: trpcMock,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({ t: (k: string) => k, locale: "ko" }),
}));

import { AdminProductForm } from "./AdminProductForm";

const dummyExistingProduct = {
  id: "p1",
  name: "기존정수기",
  category: "정수기",
  monthlyFee: 31900,
} as any;

describe("AdminProductForm 가격 수정 권한 (PL-B4c / PL-B4d)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("팀장(canR2=false)·기존 제품 편집 → 가격 입력 disabled 및 안내 문구 보임", () => {
    render(<AdminProductForm initialProduct={dummyExistingProduct} onSuccess={vi.fn()} onCancel={vi.fn()} canR2={false} />);

    // 기본 정보 탭의 요금 입력 비활성화 및 안내 문구 확인
    expect(screen.getAllByText("가격은 대표만 바꿀 수 있습니다.").length).toBeGreaterThan(0);

    const monthlyInput = screen.getByPlaceholderText("31900") as HTMLInputElement;
    expect(monthlyInput.disabled).toBe(true);

    // 가격표 탭으로 전환
    const priceTableTabBtn = screen.getByText("가격표");
    fireEvent.click(priceTableTabBtn);

    expect(screen.getAllByText("가격은 대표만 바꿀 수 있습니다.").length).toBeGreaterThan(0);

    // 프로모션 탭으로 전환
    const promoTabBtn = screen.getByText(/프로모션/);
    fireEvent.click(promoTabBtn);

    expect(screen.getAllByText("가격은 대표만 바꿀 수 있습니다.").length).toBeGreaterThan(0);
    const addPromoBtn = screen.getByText("프로모션 추가").closest("button") as HTMLButtonElement;
    expect(addPromoBtn.disabled).toBe(true);
  });

  it("팀장(canR2=false)·새 제품(initialProduct 없음) → 가격 입력 활성화", () => {
    render(<AdminProductForm initialProduct={null} onSuccess={vi.fn()} onCancel={vi.fn()} canR2={false} />);

    expect(screen.queryByText("가격은 대표만 바꿀 수 있습니다.")).toBeNull();

    const monthlyInput = screen.getByPlaceholderText("31900") as HTMLInputElement;
    expect(monthlyInput.disabled).toBe(false);

    // 가격표 탭으로 전환
    const priceTableTabBtn = screen.getByText("가격표");
    fireEvent.click(priceTableTabBtn);
    expect(screen.queryByText("가격은 대표만 바꿀 수 있습니다.")).toBeNull();

    // 프로모션 탭으로 전환
    const promoTabBtn = screen.getByText(/프로모션/);
    fireEvent.click(promoTabBtn);
    expect(screen.queryByText("가격은 대표만 바꿀 수 있습니다.")).toBeNull();
    const addPromoBtn = screen.getByText("프로모션 추가").closest("button") as HTMLButtonElement;
    expect(addPromoBtn.disabled).toBe(false);
  });

  it("대표(canR2=true) → 가격 입력 활성화 및 안내 문구 없음", () => {
    render(<AdminProductForm initialProduct={null} onSuccess={vi.fn()} onCancel={vi.fn()} canR2={true} />);

    expect(screen.queryByText("가격은 대표만 바꿀 수 있습니다.")).toBeNull();

    const monthlyInput = screen.getByPlaceholderText("31900") as HTMLInputElement;
    expect(monthlyInput.disabled).toBe(false);

    // 가격표 탭으로 전환
    const priceTableTabBtn = screen.getByText("가격표");
    fireEvent.click(priceTableTabBtn);
    expect(screen.queryByText("가격은 대표만 바꿀 수 있습니다.")).toBeNull();

    // 프로모션 탭으로 전환
    const promoTabBtn = screen.getByText(/프로모션/);
    fireEvent.click(promoTabBtn);
    expect(screen.queryByText("가격은 대표만 바꿀 수 있습니다.")).toBeNull();
    const addPromoBtn = screen.getByText("프로모션 추가").closest("button") as HTMLButtonElement;
    expect(addPromoBtn.disabled).toBe(false);
  });
});
