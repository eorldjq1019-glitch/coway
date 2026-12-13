// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { AdminInboxFilterChips, SOURCE_OPTIONS } from "./AdminInboxFilterChips";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (k: string) => {
      if (k === "admin.filter.marketing") return "마케팅 동의";
      if (k === "admin.filter.marketingAll") return "마케팅 전체";
      if (k === "inbox.source.promo") return "행사 페이지";
      if (k === "inbox.source.agent") return "AI 에이전트 대리 접수";
      if (k === "inbox.source.home_form") return "홈페이지 상담 신청";
      if (k === "inbox.source.home_tour") return "옛 3D 쇼룸";
      return k;
    },
  }),
}));

describe("AdminInboxFilterChips", () => {
  afterEach(() => {
    cleanup();
    document.body.innerHTML = "";
  });

  it("renders marketing filter chips and triggers onToggleMarketing", () => {
    const handleToggle = vi.fn();
    const { rerender } = render(
      <AdminInboxFilterChips marketingOnly={false} onToggleMarketing={handleToggle} count={5} />
    );

    const allBtn = screen.getByTestId("filter-chip-all");
    const marketingBtn = screen.getByTestId("filter-chip-marketing");

    expect(allBtn.getAttribute("aria-pressed")).toBe("true");
    expect(marketingBtn.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByText("5")).toBeDefined();

    fireEvent.click(marketingBtn);
    expect(handleToggle).toHaveBeenCalledWith(true);

    rerender(<AdminInboxFilterChips marketingOnly={true} onToggleMarketing={handleToggle} count={5} />);
    expect(allBtn.getAttribute("aria-pressed")).toBe("false");
    expect(marketingBtn.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(allBtn);
    expect(handleToggle).toHaveBeenCalledWith(false);
  });

  it("renders source chips and triggers onSourceChange with selected value or undefined on toggle", () => {
    const handleSourceChange = vi.fn();
    const { rerender } = render(
      <AdminInboxFilterChips
        marketingOnly={false}
        onToggleMarketing={vi.fn()}
        source={undefined}
        onSourceChange={handleSourceChange}
      />
    );

    // partner_application 제거 확인
    expect(SOURCE_OPTIONS).not.toContain("partner_application");
    expect(SOURCE_OPTIONS).toEqual(["promo", "agent", "home_form", "home_tour", "meta_sheet", "kakao_sheet"]);
    expect(screen.queryByTestId("filter-chip-source-partner_application")).toBeNull();

    for (const opt of SOURCE_OPTIONS) {
      expect(screen.getByTestId(`filter-chip-source-${opt}`)).toBeDefined();
    }

    // 한글 라벨 렌더링 확인 및 영어 코드 노출 방지 확인
    expect(screen.getByText("행사 페이지")).toBeDefined();
    expect(screen.getByText("AI 에이전트 대리 접수")).toBeDefined();
    expect(screen.getByText("홈페이지 상담 신청")).toBeDefined();
    expect(screen.getByText("옛 3D 쇼룸")).toBeDefined();

    expect(screen.queryByText("promo")).toBeNull();
    expect(screen.queryByText("agent")).toBeNull();
    expect(screen.queryByText("home_form")).toBeNull();
    expect(screen.queryByText("home_tour")).toBeNull();

    const promoBtn = screen.getByTestId("filter-chip-source-promo");
    expect(promoBtn.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(promoBtn);
    expect(handleSourceChange).toHaveBeenCalledWith("promo");

    rerender(
      <AdminInboxFilterChips
        marketingOnly={false}
        onToggleMarketing={vi.fn()}
        source="promo"
        onSourceChange={handleSourceChange}
      />
    );
    expect(screen.getByTestId("filter-chip-source-promo").getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(promoBtn);
    expect(handleSourceChange).toHaveBeenCalledWith(undefined);
  });
});
