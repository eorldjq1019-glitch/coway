// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { CategoryBestPicker } from "./CategoryBestPicker";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";

describe("CategoryBestPicker", () => {
  afterEach(() => {
    cleanup();
  });

  const allProducts = [
    { id: "p1", name: "아이콘 정수기 1", model: "CP-101" },
    { id: "p2", name: "아이콘 정수기 2", model: "CP-102" },
    { id: "p3", name: "아이콘 정수기 3", model: "CP-103" },
    { id: "p4", name: "아이콘 정수기 4", model: "CP-104" },
    { id: "p5", name: "아이콘 정수기 5", model: "CP-105" },
    { id: "p6", name: "노블 공기청정기", model: "AP-201" },
  ];

  it("하위 분류 편집 중엔 안 보임 (null 렌더링)", () => {
    const onChange = vi.fn();
    const { container } = render(
      <CategoryBestPicker
        parentId="parent-root"
        bestProductIds={[]}
        onChange={onChange}
        allProducts={allProducts}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("최상위 분류 편집 중이고 비어 있으면 자동 5개 안내문 노출", () => {
    const onChange = vi.fn();
    render(
      <CategoryBestPicker
        parentId={null}
        bestProductIds={[]}
        onChange={onChange}
        allProducts={allProducts}
      />
    );
    expect(screen.getByText(STORE_SITE_TEXT.categoryBestEmptyNotice)).toBeDefined();
  });

  it("▲ 순서 반영: 2번째 상품의 위로 버튼 클릭 시 순서 변경", () => {
    const onChange = vi.fn();
    render(
      <CategoryBestPicker
        parentId={null}
        bestProductIds={["p1", "p2"]}
        onChange={onChange}
        allProducts={allProducts}
      />
    );

    const upButtons = screen.getAllByLabelText(STORE_SITE_TEXT.categoryBestMoveUp);
    expect(upButtons).toHaveLength(2);
    expect((upButtons[0] as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(upButtons[1]);
    expect(onChange).toHaveBeenCalledWith(["p2", "p1"]);
  });

  it("5개면 추가 비활성: 5개 지정 시 검색 결과의 추가 버튼이 비활성화됨", () => {
    const onChange = vi.fn();
    render(
      <CategoryBestPicker
        parentId={null}
        bestProductIds={["p1", "p2", "p3", "p4", "p5"]}
        onChange={onChange}
        allProducts={allProducts}
      />
    );

    const searchInput = screen.getByPlaceholderText(STORE_SITE_TEXT.categoryBestSelectPlaceholder);
    fireEvent.change(searchInput, { target: { value: "노블" } });

    const addButton = screen.getByRole("button", { name: STORE_SITE_TEXT.categoryBestAdd });
    expect((addButton as HTMLButtonElement).disabled).toBe(true);
  });

  it("빼기(제외) 버튼 클릭 시 상품 제거", () => {
    const onChange = vi.fn();
    render(
      <CategoryBestPicker
        parentId={null}
        bestProductIds={["p1", "p2"]}
        onChange={onChange}
        allProducts={allProducts}
      />
    );

    const removeButtons = screen.getAllByLabelText(STORE_SITE_TEXT.categoryBestRemove);
    expect(removeButtons).toHaveLength(2);

    fireEvent.click(removeButtons[0]);
    expect(onChange).toHaveBeenCalledWith(["p2"]);
  });

  it("최상위 → 하위 분류로 prop 이 바뀌어도 오류 없이 사라짐(같은 컴포넌트 rerender)", () => {
    const onChange = vi.fn();
    const { container, rerender } = render(
      <CategoryBestPicker
        parentId={null}
        bestProductIds={[]}
        onChange={onChange}
        allProducts={allProducts}
      />
    );
    expect(container.firstChild).not.toBeNull();

    rerender(
      <CategoryBestPicker
        parentId="sub-category-id"
        bestProductIds={[]}
        onChange={onChange}
        allProducts={allProducts}
      />
    );
    expect(container.firstChild).toBeNull();
  });
});
