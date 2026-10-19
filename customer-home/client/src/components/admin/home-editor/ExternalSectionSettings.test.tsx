// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { ExternalSectionSettings } from "./ExternalSectionSettings";
import { SectionSettingsDrawer } from "./SectionSettingsDrawer";
import { EditableSection } from "./EditableSection";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";
import { DEFAULT_HOME_LAYOUT } from "@shared/homeLayout";

vi.mock("@/components/admin/store-site/BannerManagerTab", () => ({
  BannerManagerTab: () => <div data-testid="mock-banner-manager-tab">BannerMock</div>,
}));

vi.mock("@/components/admin/AdminHomeBenefitsCard", () => ({
  AdminHomeBenefitsCard: ({ isPresident }: { isPresident?: boolean }) => (
    <div data-testid="mock-home-benefits-card" data-president={String(isPresident)}>
      BenefitsMock
    </div>
  ),
}));

vi.mock("@/components/admin/AdminHomeVideoPanel", () => ({
  AdminHomeVideoPanel: () => <div data-testid="mock-home-video-panel">VideoMock</div>,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    products: {
      adminList: {
        useQuery: () => ({ data: [], isLoading: false }),
      },
    },
  },
}));

describe("ExternalSectionSettings & HED4b Drawer", () => {
  afterEach(() => {
    cleanup();
  });

  it("1. 서랍 맨 위에 안내 띠가 노출된다", () => {
    render(<ExternalSectionSettings sectionId="hero" isSuperAdmin={false} />);
    expect(screen.getByTestId("external-settings-notice")).toBeDefined();
    expect(screen.getByText(HOME_EDITOR_TEXT.externalNoticeBanner)).toBeDefined();
  });

  it("2. hero ⚙ 선택 시 BannerManagerTab 표식 컴포넌트가 렌더된다", async () => {
    render(<ExternalSectionSettings sectionId="hero" isSuperAdmin={false} />);
    const banner = await screen.findByTestId("mock-banner-manager-tab");
    expect(banner).toBeDefined();
  });

  it("3. benefit ⚙ 선택 시 AdminHomeBenefitsCard(isPresident: true) 표식 컴포넌트가 렌더된다", async () => {
    render(<ExternalSectionSettings sectionId="benefit" isSuperAdmin={false} />);
    const card = await screen.findByTestId("mock-home-benefits-card");
    expect(card).toBeDefined();
    expect(card.getAttribute("data-president")).toBe("true");
  });

  it("4. video + 대표 (super_admin 아님) → 안내 문구 노출 및 영상 패널 없음", () => {
    render(<ExternalSectionSettings sectionId="video" isSuperAdmin={false} />);
    expect(screen.getByTestId("video-dev-only-notice")).toBeDefined();
    expect(screen.getByText(HOME_EDITOR_TEXT.videoDevOnlyNotice)).toBeDefined();
    expect(screen.queryByTestId("mock-home-video-panel")).toBeNull();
  });

  it("5. video + super_admin → 영상 패널 표식 컴포넌트가 렌더된다", async () => {
    render(<ExternalSectionSettings sectionId="video" isSuperAdmin={true} />);
    const panel = await screen.findByTestId("mock-home-video-panel");
    expect(panel).toBeDefined();
    expect(screen.queryByTestId("video-dev-only-notice")).toBeNull();
  });

  it("6. SectionSettingsDrawer: hero 선택 시 넓은 폭과 ExternalSectionSettings 렌더", async () => {
    render(
      <SectionSettingsDrawer
        isOpen={true}
        onClose={vi.fn()}
        sectionId="hero"
        layout={DEFAULT_HOME_LAYOUT}
        onUpdateShortcuts={vi.fn()}
        onUpdateFinder={vi.fn()}
        isSuperAdmin={false}
      />
    );
    const drawer = screen.getByTestId("section-settings-drawer");
    expect(drawer.className).toContain("home-editor-drawer-wide");
    expect(await screen.findByTestId("mock-banner-manager-tab")).toBeDefined();
  });

  it("7. SectionSettingsDrawer: categoryShortcuts 등 기존 ⚙ 는 그대로 기존 폼 렌더", () => {
    render(
      <SectionSettingsDrawer
        isOpen={true}
        onClose={vi.fn()}
        sectionId="categoryShortcuts"
        layout={DEFAULT_HOME_LAYOUT}
        onUpdateShortcuts={vi.fn()}
        onUpdateFinder={vi.fn()}
      />
    );
    const drawer = screen.getByTestId("section-settings-drawer");
    expect(drawer.className).not.toContain("home-editor-drawer-wide");
    expect(screen.queryByTestId("external-section-settings")).toBeNull();
    expect(screen.getByText(HOME_EDITOR_TEXT.shortcutsAddBtn)).toBeDefined();
  });

  it("8. EditableSection: hero, benefit, video 에도 ⚙ 설정 버튼이 노출된다", () => {
    const onOpen = vi.fn();
    const { rerender } = render(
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
        onOpenSettings={onOpen}
      >
        <div>Hero Content</div>
      </EditableSection>
    );
    expect(screen.getByTestId("settings-btn-hero")).toBeDefined();

    rerender(
      <EditableSection
        sectionId="benefit"
        visible={true}
        isSelected={true}
        linkTestMode={false}
        isFirst={false}
        isLast={false}
        onSelect={vi.fn()}
        onMoveUp={vi.fn()}
        onMoveDown={vi.fn()}
        onToggleVisible={vi.fn()}
        onOpenSettings={onOpen}
      >
        <div>Benefit Content</div>
      </EditableSection>
    );
    expect(screen.getByTestId("settings-btn-benefit")).toBeDefined();

    rerender(
      <EditableSection
        sectionId="video"
        visible={true}
        isSelected={true}
        linkTestMode={false}
        isFirst={false}
        isLast={false}
        onSelect={vi.fn()}
        onMoveUp={vi.fn()}
        onMoveDown={vi.fn()}
        onToggleVisible={vi.fn()}
        onOpenSettings={onOpen}
      >
        <div>Video Content</div>
      </EditableSection>
    );
    expect(screen.getByTestId("settings-btn-video")).toBeDefined();
  });
});
