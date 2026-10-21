// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { AdminProductCardGrid } from "./AdminProductCardGrid";

afterEach(cleanup);

describe("AdminProductCardGrid", () => {
  const dummyProduct = {
    id: "p-test-1",
    name: "테스트 정수기 <script>alert(1)</script>",
    model: "CHP-1234D",
    visible: true,
    category: "정수기",
    monthlyFee: 29900,
    dimensions: { widthMm: 180, depthMm: 340, heightMm: 385 },
  };

  it("data-testid 존재 확인 및 카드·수정·삭제 버튼 렌더링", () => {
    const onSelect = vi.fn();
    const onDelete = vi.fn();
    render(
      <AdminProductCardGrid
        products={[dummyProduct as any]}
        onSelectProduct={onSelect}
        onDeleteProduct={onDelete}
      />
    );

    const card = screen.getByTestId("admin-product-card");
    expect(card).toBeDefined();
    expect(card.getAttribute("data-product-id")).toBe("p-test-1");
    expect(card.getAttribute("data-product-name")).toBe(dummyProduct.name);
    expect(card.textContent).toContain(dummyProduct.name);

    const editBtn = screen.getByTestId("admin-product-edit-btn");
    expect(editBtn).toBeDefined();

    const deleteBtn = screen.getByTestId("admin-product-delete-btn");
    expect(deleteBtn).toBeDefined();
  });

  it("카드 클릭 시 onSelectProduct 1회만 호출", () => {
    const onSelect = vi.fn();
    const onDelete = vi.fn();
    render(
      <AdminProductCardGrid
        products={[dummyProduct as any]}
        onSelectProduct={onSelect}
        onDeleteProduct={onDelete}
      />
    );

    const cardContainer = screen.getByText("CHP-1234D").closest(".admin-product-card-container");
    expect(cardContainer).not.toBeNull();
    if (cardContainer) {
      fireEvent.click(cardContainer);
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledWith(dummyProduct);
      expect(onDelete).not.toHaveBeenCalled();
    }
  });

  it("수정 버튼 클릭 시 onSelectProduct 1회만 호출 (카드 클릭과 중복 없음)", () => {
    const onSelect = vi.fn();
    const onDelete = vi.fn();
    render(
      <AdminProductCardGrid
        products={[dummyProduct as any]}
        onSelectProduct={onSelect}
        onDeleteProduct={onDelete}
      />
    );

    const editBtn = screen.getByTestId("admin-product-edit-btn");
    fireEvent.click(editBtn);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(dummyProduct);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("삭제 버튼 클릭 시 onDeleteProduct 1회만 호출 (onSelectProduct 미호출)", () => {
    const onSelect = vi.fn();
    const onDelete = vi.fn();
    render(
      <AdminProductCardGrid
        products={[dummyProduct as any]}
        onSelectProduct={onSelect}
        onDeleteProduct={onDelete}
      />
    );

    const deleteBtn = screen.getByTestId("admin-product-delete-btn");
    fireEvent.click(deleteBtn);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith(dummyProduct.id, dummyProduct.name);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("Ctrl/Cmd/휠 클릭 시에는 onSelectProduct를 호출하지 않고 새 탭 이동 허용", () => {
    const onSelect = vi.fn();
    render(
      <AdminProductCardGrid
        products={[dummyProduct as any]}
        onSelectProduct={onSelect}
      />
    );

    const cardContainer = screen.getByText("CHP-1234D").closest(".admin-product-card-container");
    if (cardContainer) {
      fireEvent.click(cardContainer, { ctrlKey: true });
      expect(onSelect).not.toHaveBeenCalled();

      fireEvent.click(cardContainer, { metaKey: true });
      expect(onSelect).not.toHaveBeenCalled();

      fireEvent.click(cardContainer, { button: 1 });
      expect(onSelect).not.toHaveBeenCalled();
    }
  });

  it("priceTable 없는 제품이어도 카드 렌더링이 깨지지 않음", () => {
    const noPriceProd = {
      id: "p-no-price",
      name: "가격표 없는 제품",
      model: "NP-001",
      visible: true,
      priceTable: undefined,
    };
    const { container } = render(
      <AdminProductCardGrid
        products={[noPriceProd as any]}
        onSelectProduct={vi.fn()}
      />
    );
    expect(container).toBeDefined();
    expect(screen.getByText("가격표 없는 제품")).toBeDefined();
  });

  it("제품명 <script> 및 아주 긴 이름이 안전하게 렌더링됨", () => {
    const dangerousProd = {
      id: "p-xss",
      name: "안전한이름 <script>window.__xss=true</script> " + "A".repeat(200),
      model: "XSS-999",
      visible: true,
    };
    render(
      <AdminProductCardGrid
        products={[dangerousProd as any]}
        onSelectProduct={vi.fn()}
      />
    );
    expect((window as any).__xss).toBeUndefined();
    expect(screen.getByText(/안전한이름/)).toBeDefined();
  });

  it("빈 제품 목록일 때 빈 상태 문구 렌더링", () => {
    render(
      <AdminProductCardGrid
        products={[]}
        onSelectProduct={vi.fn()}
      />
    );
    expect(screen.getByText("이 분류에 등록된 제품이 없습니다.")).toBeDefined();
  });

  it("숨김 제품(visible=false)은 숨김 배지가 표시됨", () => {
    const hiddenProd = {
      id: "p-hidden",
      name: "비공개 모델",
      model: "HD-001",
      visible: false,
    };
    const { container } = render(
      <AdminProductCardGrid
        products={[hiddenProd as any]}
        onSelectProduct={vi.fn()}
      />
    );
    const badge = container.querySelector(".admin-card-badge-hidden");
    expect(badge).not.toBeNull();
    expect(badge?.textContent).toContain("숨김");
  });
});
