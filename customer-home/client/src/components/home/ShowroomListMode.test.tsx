// @vitest-environment jsdom
import React from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, expect, it, vi, afterEach } from "vitest";
import { ShowroomListMode } from "./ShowroomListMode";

vi.mock("@/components/home/1an/MobileProductModelSheet", () => ({
  MobileProductModelSheet: (p: any) => <div data-testid="sheet" data-category={p.categoryKey} />,
}));
vi.mock("@/components/home/1an/MobileProductModelSheetPrice", () => ({
  MobileProductModelSheetPrice: () => <div />,
}));
vi.mock("@/components/home/CatalogUnavailable", () => ({
  CatalogUnavailable: ({ onRetry }: any) => <button type="button" onClick={onRetry}>다시 시도</button>,
}));
vi.mock("@/components/home/1an/EmptyCatalogNotice", () => ({ EmptyCatalogNotice: () => <div /> }));

const mk = (id: string, category: string) => ({ id, name: `제품${id}`, category, image: "/x.png", monthlyFee: 1000 }) as any;
const products = [mk("a", "정수기"), mk("b", "정수기"), mk("c", "공기청정기")];
const base = { products, status: "ready" as const, onRetry: vi.fn(), selectedIds: [], onToggleProduct: vi.fn(), onConsult: vi.fn() };

afterEach(cleanup);

describe("ShowroomListMode", () => {
  it("ready: 카테고리 제목 2개, 카드 3개", () => {
    render(<ShowroomListMode {...base} />);
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(2);
    expect(screen.getAllByAltText(/제품/)).toHaveLength(3);
  });

  it("카드 클릭 → 그 카테고리로 시트 열림", () => {
    render(<ShowroomListMode {...base} />);
    fireEvent.click(screen.getByAltText("제품c"));
    expect(screen.getByTestId("sheet").getAttribute("data-category")).toBe("공기청정기");
  });

  it("상담 버튼 → onConsult 1회", () => {
    const onConsult = vi.fn();
    render(<ShowroomListMode {...base} onConsult={onConsult} />);
    fireEvent.click(screen.getByRole("button", { name: "상담 신청" }));
    expect(onConsult).toHaveBeenCalledTimes(1);
  });

  it("선택 1개 → (1) 과 담김 1개", () => {
    render(<ShowroomListMode {...base} selectedIds={["a"]} />);
    expect(screen.getByRole("button", { name: "상담 신청 (1)" })).toBeTruthy();
    expect(screen.getAllByText("담김")).toHaveLength(1);
  });

  it("error → 다시 시도 → onRetry 1회", () => {
    const onRetry = vi.fn();
    render(<ShowroomListMode {...base} status="error" onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
