/** @vitest-environment jsdom */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import fs from "fs";
import path from "path";
import { GROWTH_TEXTS } from "./growth/growthTexts";
import { PromotionRulePanel } from "./growth/PromotionRulePanel";

// Mock trpc for PromotionRulePanel
vi.mock("@/lib/trpc", () => ({
  trpc: {
    adminOps: {
      createPromotionRule: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    growthRules: {
      setPromotionProducts: {
        useMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue({}), isPending: false }),
      },
      setPromotionStatus: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      deletePromotionRule: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      updatePromotionRule: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      updateCompatibilityRule: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    products: {
      adminList: {
        useQuery: () => ({
          data: [
            { id: "p1", name: "정수기A" },
            { id: "p2", name: "정수기B" },
            { id: "p3", name: "공기청정기C" },
            { id: "p4", name: "비데D" },
            { id: "p5", name: "연수기E" },
          ],
          isLoading: false,
        }),
      },
    },
  },
}));

describe("PL-DEN1 density checks", () => {
  it("(a) AdminShell.tsx 원문의 OnboardingChecklist 렌더 조건에 location === adminPath('/') 가 들어 있다", () => {
    const filePath = path.resolve(__dirname, "../../pages/AdminShell.tsx");
    const content = fs.readFileSync(filePath, "utf-8");
    expect(content).toMatch(/meQuery\.data[\s\S]*?userRole === "agent"[\s\S]*?location === adminPath\("\/"\)/);
  });

  it("(b) AdminDashboard.tsx 원문의 지표 그리드 className 이 grid-cols-2 로 시작하는 기본값을 갖고 grid grid-cols-1 gap-3 sm:grid-cols-2 문자열은 없다", () => {
    const filePath = path.resolve(__dirname, "../../pages/AdminDashboard.tsx");
    const content = fs.readFileSync(filePath, "utf-8");
    expect(content).toContain("grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-3");
    expect(content).not.toContain("grid grid-cols-1 gap-3 sm:grid-cols-2");
  });

  it("(c) AdminKanbanCRM.tsx 원문에 stageItems.length === 0 분기와 문구 '고객 없음' 이 있다", () => {
    const filePath = path.resolve(__dirname, "./AdminKanbanCRM.tsx");
    const content = fs.readFileSync(filePath, "utf-8");
    expect(content).toContain("stageItems.length === 0");
    expect(content).toContain("고객 없음");
  });

  it("(d) PromotionRulePanel 제품 5개 렌더 및 검색 필터링과 maxHeight 컨테이너", () => {
    const { container } = render(
      <PromotionRulePanel data={[]} onRefetch={() => {}} canDelete={true} />
    );

    const searchInput = screen.getByPlaceholderText(GROWTH_TEXTS.promoProductSearch || "제품 이름으로 찾기");
    expect(searchInput).toBeTruthy();

    // 초기 5개 칩 확인
    expect(screen.getByText("정수기A")).toBeTruthy();
    expect(screen.getByText("정수기B")).toBeTruthy();
    expect(screen.getByText("공기청정기C")).toBeTruthy();
    expect(screen.getByText("비데D")).toBeTruthy();
    expect(screen.getByText("연수기E")).toBeTruthy();

    // "정수기" 검색 시 2개만 노출
    fireEvent.change(searchInput, { target: { value: "정수기" } });
    expect(screen.getByText("정수기A")).toBeTruthy();
    expect(screen.getByText("정수기B")).toBeTruthy();
    expect(screen.queryByText("공기청정기C")).toBeNull();
    expect(screen.queryByText("비데D")).toBeNull();
    expect(screen.queryByText("연수기E")).toBeNull();

    // 검색어 지우면 5개 모두 다시 노출
    fireEvent.change(searchInput, { target: { value: "" } });
    expect(screen.getByText("정수기A")).toBeTruthy();
    expect(screen.getByText("정수기B")).toBeTruthy();
    expect(screen.getByText("공기청정기C")).toBeTruthy();
    expect(screen.getByText("비데D")).toBeTruthy();
    expect(screen.getByText("연수기E")).toBeTruthy();

    // 칩 목록 컨테이너 style 에 maxHeight 확인
    const chipContainer = container.querySelector('[data-testid="promo-chips-container"]') ||
      container.querySelector('div[style*="max-height"], div[style*="maxHeight"]');
    expect(chipContainer).not.toBeNull();
    const styleAttr = chipContainer?.getAttribute("style") || "";
    expect(styleAttr).toMatch(/max-height:\s*240px|maxHeight:\s*240px/);
  });
});
