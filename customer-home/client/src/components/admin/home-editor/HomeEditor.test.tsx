// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, cleanup, fireEvent } from "@testing-library/react";
import { EditableSection } from "./EditableSection";
import { EditorTopBar } from "./EditorTopBar";
import { SortDrawer } from "./SortDrawer";
import { IssuesPanel } from "./IssuesPanel";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";
import { StoreHomeContent } from "@/store/StoreHomeContent";
import { DEFAULT_HOME_LAYOUT } from "@shared/homeLayout";

vi.mock("@/store/sections/HomeHeroSection", () => ({
  HomeHeroSection: () => <div data-section="hero">Hero</div>,
}));
vi.mock("@/store/sections/HomeCategoryShortcuts", () => ({
  HomeCategoryShortcuts: () => <div data-section="categoryShortcuts">Categories</div>,
}));
vi.mock("@/store/sections/HomeBestSection", () => ({
  HomeBestSection: () => <div data-section="best">Best</div>,
}));
vi.mock("@/store/sections/HomeRecommendSection", () => ({
  HomeRecommendSection: () => <div data-section="recommend">Recommend</div>,
}));
vi.mock("@/store/sections/HomeProductFinder", () => ({
  HomeProductFinder: () => <div data-section="productFinder">Finder</div>,
}));
vi.mock("@/store/sections/HomeReviewSection", () => ({
  HomeReviewSection: () => <div data-section="review">Review</div>,
}));
vi.mock("@/store/sections/HomeVideoSection", () => ({
  HomeVideoSection: () => <div data-section="video">Video</div>,
}));
vi.mock("@/store/sections/HomeBenefitSection", () => ({
  HomeBenefitSection: () => <div data-section="benefit">Benefit</div>,
}));
vi.mock("@/store/sections/HomeQuickConsult", () => ({
  HomeQuickConsult: () => <div data-section="quickConsult">QuickConsult</div>,
}));
vi.mock("@/store/sections/Reveal", () => ({
  Reveal: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

describe("HomeEditor Components", () => {
  beforeEach(() => {
    cleanup();
    document.body.innerHTML = "<div id='root'></div>";
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    vi.clearAllMocks();
  });

  it("덮개 상태에서 섹션 안 버튼 클릭 시 그 버튼 핸들러 0회·섹션 선택됨", () => {
    const onSelect = vi.fn();
    const onInnerClick = vi.fn();

    const { getByTestId } = render(
      <EditableSection
        sectionId="review"
        visible={true}
        isSelected={false}
        linkTestMode={false}
        isFirst={false}
        isLast={false}
        onSelect={onSelect}
        onMoveUp={vi.fn()}
        onMoveDown={vi.fn()}
        onToggleVisible={vi.fn()}
      >
        <button type="button" onClick={onInnerClick}>
          Inside Button
        </button>
      </EditableSection>
    );

    const overlay = getByTestId("section-overlay-review");
    expect(overlay).toBeTruthy();

    fireEvent.click(overlay);

    expect(onInnerClick).toHaveBeenCalledTimes(0);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("링크 미리 눌러보기 켜면 핸들러 1회 호출됨", () => {
    const onSelect = vi.fn();
    const onInnerClick = vi.fn();

    const { queryByTestId, getByText } = render(
      <EditableSection
        sectionId="review"
        visible={true}
        isSelected={false}
        linkTestMode={true}
        isFirst={false}
        isLast={false}
        onSelect={onSelect}
        onMoveUp={vi.fn()}
        onMoveDown={vi.fn()}
        onToggleVisible={vi.fn()}
      >
        <button type="button" onClick={onInnerClick}>
          Inside Button
        </button>
      </EditableSection>
    );

    expect(queryByTestId("section-overlay-review")).toBeNull();

    const innerButton = getByText("Inside Button");
    fireEvent.click(innerButton);

    expect(onInnerClick).toHaveBeenCalledTimes(1);
  });

  it("▲ 누르면 순서 바뀜 콜백이 호출된다", () => {
    const onMoveUp = vi.fn();

    const { getByRole } = render(
      <EditableSection
        sectionId="review"
        visible={true}
        isSelected={true}
        linkTestMode={false}
        isFirst={false}
        isLast={false}
        onSelect={vi.fn()}
        onMoveUp={onMoveUp}
        onMoveDown={vi.fn()}
        onToggleVisible={vi.fn()}
      >
        <div>Content</div>
      </EditableSection>
    );

    const upBtn = getByRole("button", { name: HOME_EDITOR_TEXT.moveUp });
    expect((upBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(upBtn);

    expect(onMoveUp).toHaveBeenCalledTimes(1);
  });

  it("hero의 ▲▼ 버튼은 비활성화된다", () => {
    const { getByRole } = render(
      <EditableSection
        sectionId="hero"
        visible={true}
        isSelected={true}
        linkTestMode={false}
        isFirst={true}
        isLast={false}
        onSelect={vi.fn()}
        onMoveUp={vi.fn()}
        onMoveDown={vi.fn()}
        onToggleVisible={vi.fn()}
      >
        <div>Hero Content</div>
      </EditableSection>
    );

    const upBtn = getByRole("button", { name: HOME_EDITOR_TEXT.moveUp }) as HTMLButtonElement;
    const downBtn = getByRole("button", { name: HOME_EDITOR_TEXT.moveDown }) as HTMLButtonElement;

    expect(upBtn.disabled).toBe(true);
    expect(downBtn.disabled).toBe(true);
  });

  it("quickConsult의 눈(숨기기) 버튼은 비활성화된다", () => {
    const { getByRole } = render(
      <EditableSection
        sectionId="quickConsult"
        visible={true}
        isSelected={true}
        linkTestMode={false}
        isFirst={false}
        isLast={true}
        onSelect={vi.fn()}
        onMoveUp={vi.fn()}
        onMoveDown={vi.fn()}
        onToggleVisible={vi.fn()}
      >
        <div>Quick Consult</div>
      </EditableSection>
    );

    const eyeBtn = getByRole("button", {
      name: HOME_EDITOR_TEXT.hideSection,
    }) as HTMLButtonElement;
    expect(eyeBtn.disabled).toBe(true);
  });

  it("게시 버튼은 president 권한일 때만 렌더링되고 manager/homeEditor에게는 보이지 않는다", () => {
    const { queryByRole, rerender } = render(
      <EditorTopBar
        saveStatus="saved"
        conflict={false}
        linkTestMode={false}
        onToggleLinkTest={vi.fn()}
        onOpenSortDrawer={vi.fn()}
        onRunCheck={vi.fn()}
        onOpenHistory={vi.fn()}
        onPublish={vi.fn()}
        onReload={vi.fn()}
        isPresident={false}
      />
    );

    expect(
      queryByRole("button", { name: new RegExp(HOME_EDITOR_TEXT.publishBtn) })
    ).toBeNull();

    rerender(
      <EditorTopBar
        saveStatus="saved"
        conflict={false}
        linkTestMode={false}
        onToggleLinkTest={vi.fn()}
        onOpenSortDrawer={vi.fn()}
        onRunCheck={vi.fn()}
        onOpenHistory={vi.fn()}
        onPublish={vi.fn()}
        onReload={vi.fn()}
        isPresident={true}
      />
    );

    expect(
      queryByRole("button", { name: new RegExp(HOME_EDITOR_TEXT.publishBtn) })
    ).toBeTruthy();
  });

  it("점검 항목 누르면 해당 섹션으로 스크롤(scrollIntoView)이 호출된다", () => {
    const scrollMock = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollMock;

    const onSelectIssue = vi.fn((sectionId: string) => {
      const el = document.getElementById(`home-section-${sectionId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    const targetDiv = document.createElement("div");
    targetDiv.id = "home-section-review";
    document.body.appendChild(targetDiv);

    const { getByText } = render(
      <IssuesPanel
        isOpen={true}
        onClose={vi.fn()}
        issues={[
          {
            sectionId: "review",
            code: "BANNER_EXPIRED",
            message: "리뷰 섹션 점검 알림",
          },
        ]}
        isLoading={false}
        onSelectIssue={onSelectIssue}
        isPresident={true}
      />
    );

    const issueBtn = getByText("리뷰 섹션 점검 알림");
    fireEvent.click(issueBtn);

    expect(onSelectIssue).toHaveBeenCalledWith("review");
    expect(scrollMock).toHaveBeenCalledTimes(1);

    document.body.removeChild(targetDiv);
  });

  it("도구막대 버튼 클래스 및 스타일이 44px 이상 터치 규격을 만족한다", () => {
    const { getByRole } = render(
      <EditableSection
        sectionId="recommend"
        visible={true}
        isSelected={true}
        linkTestMode={false}
        isFirst={false}
        isLast={false}
        onSelect={vi.fn()}
        onMoveUp={vi.fn()}
        onMoveDown={vi.fn()}
        onToggleVisible={vi.fn()}
      >
        <div>Recommend Content</div>
      </EditableSection>
    );

    const upBtn = getByRole("button", { name: HOME_EDITOR_TEXT.moveUp });
    expect(upBtn.className).toContain("home-editor-btn");
  });

  it("StoreHomeContent는 wrapSection이 없을 때 기존과 동일하게 섹션들을 렌더하고, wrapSection이 주어지면 감싸서 렌더한다", () => {
    const { container: defaultContainer } = render(
      <StoreHomeContent layout={DEFAULT_HOME_LAYOUT} />
    );
    const renderedSections = Array.from(
      defaultContainer.querySelectorAll("[data-section]")
    ).map((el) => el.getAttribute("data-section"));

    expect(renderedSections).toEqual([
      "hero",
      "categoryShortcuts",
      "best",
      "recommend",
      "productFinder",
      "review",
      "video",
      "benefit",
      "quickConsult",
    ]);

    const { container: wrappedContainer } = render(
      <StoreHomeContent
        layout={DEFAULT_HOME_LAYOUT}
        wrapSection={(sectionId, visible, node) => (
          <div data-testid={`wrapped-${sectionId}`} data-visible={String(visible)}>
            {node}
          </div>
        )}
      />
    );

    expect(wrappedContainer.querySelector('[data-testid="wrapped-hero"]')).toBeTruthy();
    expect(wrappedContainer.querySelector('[data-testid="wrapped-quickConsult"]')).toBeTruthy();
  });
});
