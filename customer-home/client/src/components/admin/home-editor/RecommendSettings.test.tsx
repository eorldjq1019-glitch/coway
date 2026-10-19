// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";
import { RecommendSettings } from "./RecommendSettings";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";

const mockProducts = [
  { id: "p1", name: "아이콘 정수기", category: "정수기", visible: true },
  { id: "p2", name: "노블 정수기", category: "정수기", visible: true },
  { id: "p3", name: "숨김 정수기", category: "정수기", visible: false },
  { id: "p4", name: "청정기 1", category: "공기청정기", visible: true },
  { id: "p5", name: "청정기 2", category: "공기청정기", visible: true },
  { id: "p6", name: "비데 1", category: "비데", visible: true },
  { id: "p7", name: "비데 2", category: "비데", visible: true },
  { id: "p8", name: "안마의자 1", category: "안마의자", visible: true },
  { id: "p9", name: "매트리스 1", category: "매트리스", visible: true },
];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    products: {
      adminList: {
        useQuery: () => ({
          data: mockProducts,
          isLoading: false,
        }),
      },
    },
  },
}));

describe("RecommendSettings", () => {
  afterEach(() => {
    cleanup();
  });

  it("1. 숨김 상품은 '숨김' 뱃지가 표시되고 선택(추가)이 불가하다", () => {
    const onChange = vi.fn();
    const { getByTestId } = render(
      <RecommendSettings productIds={[]} onChange={onChange} />
    );

    // p3 숨김 상품 확인
    const badge = getByTestId("badge-hidden-p3");
    expect(badge).not.toBeNull();
    expect(badge.textContent).toBe(HOME_EDITOR_TEXT.recommendBadgeHidden);

    const btnAdd = getByTestId("btn-add-p3") as HTMLButtonElement;
    expect(btnAdd.disabled).toBe(true);

    fireEvent.click(btnAdd);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("2. 8개 선택 시 더 고르기(추가)가 비활성되고 최대 8개 안내문이 표시된다", () => {
    const onChange = vi.fn();
    const eightIds = ["p1", "p2", "p4", "p5", "p6", "p7", "p8", "p9"];
    const { getByTestId, queryByTestId } = render(
      <RecommendSettings productIds={eightIds} onChange={onChange} />
    );

    // 최대 8개 안내 표시
    const maxNotice = queryByTestId("recommend-max-notice");
    expect(maxNotice).not.toBeNull();
    expect(maxNotice?.textContent).toContain(HOME_EDITOR_TEXT.recommendMaxNotice);

    // 후보 목록의 추가 버튼이 모두 비활성화
    const btnAddP1 = getByTestId("btn-add-p1") as HTMLButtonElement;
    expect(btnAddP1.disabled).toBe(true);

    fireEvent.click(btnAddP1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("3. ▲ 버튼으로 순서 변경 시 onChange 가 호출되어 순서가 반영된다", () => {
    const onChange = vi.fn();
    const { getByTestId } = render(
      <RecommendSettings productIds={["p1", "p2"]} onChange={onChange} />
    );

    // 첫 번째 아이템의 위로 이동 버튼은 비활성
    const btnUpP1 = getByTestId("btn-up-p1") as HTMLButtonElement;
    expect(btnUpP1.disabled).toBe(true);

    // 두 번째 아이템 p2 의 위로 이동 버튼 클릭
    const btnUpP2 = getByTestId("btn-up-p2") as HTMLButtonElement;
    expect(btnUpP2.disabled).toBe(false);
    fireEvent.click(btnUpP2);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(["p2", "p1"]);
  });

  it("4. 빼기 버튼 클릭 시 해당 상품이 제외된 목록이 반영된다", () => {
    const onChange = vi.fn();
    const { getByTestId } = render(
      <RecommendSettings productIds={["p1", "p2"]} onChange={onChange} />
    );

    const btnRemoveP1 = getByTestId("btn-remove-p1");
    fireEvent.click(btnRemoveP1);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(["p2"]);
  });

  it("5. 비워져 있으면 '비워 두면 지금처럼 자동으로 채워요' 안내문이 표시된다", () => {
    const { getByTestId, rerender } = render(
      <RecommendSettings productIds={[]} onChange={vi.fn()} />
    );

    const emptyNotice = getByTestId("recommend-empty-notice");
    expect(emptyNotice).not.toBeNull();
    expect(emptyNotice.textContent).toContain(HOME_EDITOR_TEXT.recommendEmptyNotice);

    // 상품이 추가되면 안내문이 사라짐
    rerender(<RecommendSettings productIds={["p1"]} onChange={vi.fn()} />);
    expect(document.querySelector("[data-testid='recommend-empty-notice']")).toBeNull();
  });
});
