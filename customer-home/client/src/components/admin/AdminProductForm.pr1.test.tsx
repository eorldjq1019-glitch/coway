/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import React from "react";
(globalThis as any).React = React;

import { buildProductUpsertPayload } from "./useProductSave";
import { DEFAULT_FORM, type ProductFormData } from "./AdminProductFormTypes";
import { AdminProductFormBasic } from "./AdminProductFormBasic";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    adminAssets: {
      upload: {
        useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

describe("PL-PR1: productFormPayload 6년 요금 및 기존 필드 보존", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  const baseForm: ProductFormData = {
    ...DEFAULT_FORM,
    id: "prod-pr1-test",
    name: "PR1 정수기",
    model: "CP-PR1",
    category: "정수기",
    image: "https://example.com/test.png",
    monthlyFee: 31900,
    plan3: 31900,
    plan5: 28900,
    plan6: 27900,
    plan7: 25900,
    plan9: "",
    visible: true,
  };

  it("6년 입력 → payload rentalPlans['6년'] 포함", () => {
    const payload = buildProductUpsertPayload(baseForm, null);
    expect(payload.rentalPlans).toEqual({
      "3년": 31900,
      "5년": 28900,
      "6년": 27900,
      "7년": 25900,
    });
  });

  it("기존 9년 값이 있는 제품을 이름만 바꿔 저장 → rentalPlans가 원본과 같음(9년 포함)", () => {
    const originalProduct: any = {
      id: "prod-pr1-test",
      name: "과거 정수기",
      monthlyFee: 31900,
      rentalPlans: {
        "3년": 31900,
        "5년": 28900,
        "7년": 25900,
        "9년": 21900,
      },
      badge: "추천",
      tags: ["원룸", "투룸"],
      dimensions: { widthMm: 180, heightMm: 385, depthMm: 340 },
    };

    const formWithLegacy9: ProductFormData = {
      ...baseForm,
      name: "바뀐 이름 정수기",
      plan9: 21900,
      badge: "추천",
      tags: "원룸, 투룸",
      dimensions: { widthMm: 180, heightMm: 385, depthMm: 340 },
    } as any;

    const payload = buildProductUpsertPayload(formWithLegacy9, originalProduct, true);
    expect(payload.name).toBe("바뀐 이름 정수기");
    expect(payload.rentalPlans).toEqual({
      "3년": 31900,
      "5년": 28900,
      "6년": 27900,
      "7년": 25900,
      "9년": 21900,
    });
    expect(payload.badge).toBe("추천");
    expect(payload.tags).toEqual(["원룸", "투룸"]);
    expect(payload.dimensions).toEqual({ widthMm: 180, heightMm: 385, depthMm: 340 });
  });

  it("팀장(canEditPrice=false)이 기존 제품 저장 → 원본 rentalPlans 그대로 보존", () => {
    const originalProduct: any = {
      id: "prod-pr1-test",
      name: "원본 제품",
      monthlyFee: 31900,
      rentalPlans: {
        "3년": 31900,
        "5년": 28900,
        "9년": 22900,
      },
    };

    const formChanged: ProductFormData = {
      ...baseForm,
      monthlyFee: 99999,
      plan3: 88888,
      plan6: 77777,
    };

    const payload = buildProductUpsertPayload(formChanged, originalProduct, false);
    expect(payload.monthlyFee).toBe(31900);
    expect(payload.rentalPlans).toEqual(originalProduct.rentalPlans);
  });

  it("숨긴 칸 4종(대표 배지, 추천 주거 형태, 제품 크기 mm, AI 공간 합성 버튼)이 렌더되지 않음", () => {
    render(<AdminProductFormBasic formData={baseForm} isEditing={true} update={vi.fn()} />);

    expect(screen.queryByText(/대표 배지/)).toBeNull();
    expect(screen.queryByText(/추천 주거 형태 타겟팅/)).toBeNull();
    expect(screen.queryByText(/제품 크기 \(mm\)/)).toBeNull();
    expect(screen.queryByRole("button", { name: /AI 공간 합성 스튜디오 열기/ })).toBeNull();
  });
});
