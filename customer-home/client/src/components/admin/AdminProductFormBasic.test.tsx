/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import React from "react";
(globalThis as any).React = React;
import { AdminProductFormBasic, SHOW_LEGACY_PRODUCT_FIELDS } from "./AdminProductFormBasic";
import { DEFAULT_FORM, type ProductFormData } from "./AdminProductFormTypes";

const { recordedModalProps } = vi.hoisted(() => ({
  recordedModalProps: [] as any[],
}));

vi.mock("./studio/AdminImageStudioModal", () => ({
  AdminImageStudioModal: (props: any) => {
    recordedModalProps.push(props);
    return (
      <div
        data-testid="mock-studio-modal"
        data-product-image={props.productImage}
        data-product-id={props.productId}
        data-is-open={props.isOpen ? "true" : "false"}
      />
    );
  },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    adminAssets: {
      upload: {
        useMutation: () => ({
          mutateAsync: vi.fn(),
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

describe("AdminProductFormBasic Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    recordedModalProps.length = 0;
  });

  afterEach(() => {
    cleanup();
  });

  const baseFormData: ProductFormData = {
    ...DEFAULT_FORM,
    id: "prod-icon-1",
    name: "아이콘 정수기 2",
    category: "정수기",
    model: "CHP-7211N",
    image: "https://cdn.coway.com/icon_original.png",
  };

  it("1. 예외 없이 정상 렌더된다", () => {
    const updateFn = vi.fn();
    render(<AdminProductFormBasic formData={baseFormData} isEditing={true} update={updateFn} />);
    expect(screen.getByDisplayValue("아이콘 정수기 2")).toBeDefined();
  });

  it("2. SHOW_LEGACY_PRODUCT_FIELDS 가 false 면 'AI 공간 합성 스튜디오 열기' 버튼이 없다", () => {
    const updateFn = vi.fn();
    render(<AdminProductFormBasic formData={baseFormData} isEditing={true} update={updateFn} />);
    expect(screen.queryByText(/AI 공간 합성 스튜디오 열기/)).toBeNull();
    expect(screen.queryByText("대표 배지")).toBeNull();
    expect(screen.queryByText(/추천 주거 형태 타겟팅/)).toBeNull();
    expect(screen.queryByText("제품 크기 (mm)")).toBeNull();
  });

  it.skipIf(!SHOW_LEGACY_PRODUCT_FIELDS)("3. 원본 보존 — 같은 formData.id로 이미지만 변경 시 모달의 productImage 원본이 유지된다", () => {
    const updateFn = vi.fn();
    const { rerender, container } = render(
      <AdminProductFormBasic formData={baseFormData} isEditing={true} update={updateFn} />
    );

    // 최초 렌더 시 모달로 전달된 productImage: 원본 이미지
    expect(container.querySelector("[data-testid='mock-studio-modal']")?.getAttribute("data-product-image"))
      .toBe("https://cdn.coway.com/icon_original.png");

    // 합성 결과가 formData.image를 덮어써서 rerender된 상황 (formData.id는 동일)
    const composedFormData: ProductFormData = {
      ...baseFormData,
      image: "https://cdn.coway.com/composed_scene_result.jpg",
    };
    rerender(<AdminProductFormBasic formData={composedFormData} isEditing={true} update={updateFn} />);

    // 원본 보존 검증: 동일 id에서는 모달에 내려간 productImage가 최초 원본 그대로 유지됨
    expect(container.querySelector("[data-testid='mock-studio-modal']")?.getAttribute("data-product-image"))
      .toBe("https://cdn.coway.com/icon_original.png");
    expect(recordedModalProps[recordedModalProps.length - 1].productImage)
      .toBe("https://cdn.coway.com/icon_original.png");
  });

  it.skipIf(!SHOW_LEGACY_PRODUCT_FIELDS)("4. 원본 갱신 — formData.id 변경 시 모달의 productImage가 새 제품의 이미지로 갱신된다", () => {
    const updateFn = vi.fn();
    const { rerender, container } = render(
      <AdminProductFormBasic formData={baseFormData} isEditing={true} update={updateFn} />
    );

    expect(container.querySelector("[data-testid='mock-studio-modal']")?.getAttribute("data-product-image"))
      .toBe("https://cdn.coway.com/icon_original.png");

    // 다른 제품(id 변경)으로 전환된 상황
    const newProductFormData: ProductFormData = {
      ...baseFormData,
      id: "prod-air-2",
      name: "노블 공기청정기",
      image: "https://cdn.coway.com/air_original.png",
    };
    rerender(<AdminProductFormBasic formData={newProductFormData} isEditing={true} update={updateFn} />);

    // 원본 갱신 검증: id 변경 시 새 제품의 원본 이미지로 갱신됨
    expect(container.querySelector("[data-testid='mock-studio-modal']")?.getAttribute("data-product-image"))
      .toBe("https://cdn.coway.com/air_original.png");
    expect(recordedModalProps[recordedModalProps.length - 1].productImage)
      .toBe("https://cdn.coway.com/air_original.png");
  });

  it("5. 카테고리 선택 상자에 15개 정본 분류가 노출되고 별칭이 정규화된다", () => {
    const updateFn = vi.fn();
    const aliasFormData: ProductFormData = {
      ...baseFormData,
      category: "의류관리기",
    };
    render(<AdminProductFormBasic formData={aliasFormData} isEditing={true} update={updateFn} />);

    const select = screen.getByDisplayValue("의류청정기") as HTMLSelectElement;
    expect(select).toBeDefined();
    expect(select.tagName).toBe("SELECT");
  });

  it("6. 기존 카테고리 값이 정본 15개 외의 커스텀 값이어도 옵션에 포함되어 깨지지 않는다", () => {
    const updateFn = vi.fn();
    const customFormData: ProductFormData = {
      ...baseFormData,
      category: "특수기기",
    };
    render(<AdminProductFormBasic formData={customFormData} isEditing={true} update={updateFn} />);

    const select = screen.getByDisplayValue("특수기기") as HTMLSelectElement;
    expect(select).toBeDefined();
    expect(screen.getByRole("option", { name: "특수기기" })).toBeDefined();
  });
});

