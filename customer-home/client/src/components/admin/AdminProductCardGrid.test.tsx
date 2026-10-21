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

  it("카드 클릭 시 Link 이동 없이 onSelectProduct 1회 호출", () => {
    const onSelect = vi.fn();
    render(
      <AdminProductCardGrid
        products={[dummyProduct as any]}
        onSelectProduct={onSelect}
      />
    );

    const cardContainer = screen.getByText("CHP-1234D").closest(".admin-product-card-container");
    expect(cardContainer).toBeDefined();

    if (cardContainer) {
      fireEvent.click(cardContainer);
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledWith(dummyProduct);
    }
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
