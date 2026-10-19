// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, renderHook, act, cleanup } from "@testing-library/react";
import { EditableSection } from "./EditableSection";
import { ShortcutsSettings } from "./ShortcutsSettings";
import { FinderSettings } from "./FinderSettings";
import { EditorTopBar } from "./EditorTopBar";
import { useHomePreviewSync } from "./useHomePreviewSync";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";
import { DEFAULT_HOME_LAYOUT, type CategoryShortcutGroup } from "@shared/homeLayout";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    products: {
      adminList: {
        useQuery: () => ({
          data: [{ category: "정수기" }, { category: "공기청정기" }, { category: "비데" }],
          isLoading: false,
        }),
      },
    },
  },
}));

class MockChannel {
  name: string;
  listeners: Record<string, ((event: any) => void)[]> = {};
  closed = false;
  constructor(name: string) {
    this.name = name;
    MockChannel.instances.push(this);
  }
  static instances: MockChannel[] = [];
  static reset() { MockChannel.instances = []; }
  postMessage = vi.fn();
  addEventListener(t: string, l: (e: any) => void) {
    if (!this.listeners[t]) this.listeners[t] = [];
    this.listeners[t].push(l);
  }
  removeEventListener(t: string, l: (e: any) => void) {
    if (this.listeners[t]) this.listeners[t] = this.listeners[t].filter((x) => x !== l);
  }
  emit(t: string, e: any) { this.listeners[t]?.forEach((l) => l(e)); }
  close = vi.fn(() => { this.closed = true; });
}

describe("HomeEditorSettings", () => {
  beforeEach(() => {
    MockChannel.reset();
    vi.stubGlobal("BroadcastChannel", MockChannel);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("1. ⚙ 설정 버튼은 categoryShortcuts, productFinder 두 섹션에만 노출된다", () => {
    const onOpen = vi.fn();
    const { queryByLabelText, rerender } = render(
      <EditableSection sectionId="categoryShortcuts" visible isSelected linkTestMode={false} isFirst={false} isLast={false}
        onSelect={vi.fn()} onMoveUp={vi.fn()} onMoveDown={vi.fn()} onToggleVisible={vi.fn()} onOpenSettings={onOpen}>
        <div>Shortcuts</div>
      </EditableSection>
    );
    expect(queryByLabelText(HOME_EDITOR_TEXT.sectionSettings)).not.toBeNull();
    fireEvent.click(queryByLabelText(HOME_EDITOR_TEXT.sectionSettings)!);
    expect(onOpen).toHaveBeenCalledTimes(1);

    rerender(
      <EditableSection sectionId="productFinder" visible isSelected linkTestMode={false} isFirst={false} isLast={false}
        onSelect={vi.fn()} onMoveUp={vi.fn()} onMoveDown={vi.fn()} onToggleVisible={vi.fn()} onOpenSettings={onOpen}>
        <div>Finder</div>
      </EditableSection>
    );
    expect(queryByLabelText(HOME_EDITOR_TEXT.sectionSettings)).not.toBeNull();

    rerender(
      <EditableSection sectionId="hero" visible isSelected linkTestMode={false} isFirst={false} isLast={false}
        onSelect={vi.fn()} onMoveUp={vi.fn()} onMoveDown={vi.fn()} onToggleVisible={vi.fn()} onOpenSettings={onOpen}>
        <div>Hero</div>
      </EditableSection>
    );
    expect(queryByLabelText(HOME_EDITOR_TEXT.sectionSettings)).toBeNull();
  });

  it("2. 칸 4개일 때 삭제 비활성 및 안내문 표시, 8개일 때 추가 버튼 비활성", () => {
    const shortcuts4 = DEFAULT_HOME_LAYOUT.categoryShortcuts.slice(0, 4);
    const { getByTestId, queryByText, rerender } = render(
      <ShortcutsSettings shortcuts={shortcuts4} onChange={vi.fn()} />
    );
    expect((getByTestId("delete-shortcut-0") as HTMLButtonElement).disabled).toBe(true);
    expect(queryByText(HOME_EDITOR_TEXT.shortcutsMinNotice)).not.toBeNull();

    const shortcuts8 = [
      ...shortcuts4,
      ...shortcuts4.map((s, i) => ({ ...s, name: `${s.name}${i}` })),
    ].slice(0, 8);
    rerender(<ShortcutsSettings shortcuts={shortcuts8} onChange={vi.fn()} />);
    expect((getByTestId("add-shortcut-btn") as HTMLButtonElement).disabled).toBe(true);
  });

  it("3. 이름 21자 입력 시 오류 표시 및 layout 변경(onChange) 미호출", () => {
    const onChange = vi.fn();
    const shortcuts = DEFAULT_HOME_LAYOUT.categoryShortcuts.slice(0, 4);
    const { getByLabelText, getByTestId } = render(<ShortcutsSettings shortcuts={shortcuts} onChange={onChange} />);

    const input = getByLabelText(`${HOME_EDITOR_TEXT.shortcutsNameLabel} 1`);
    fireEvent.change(input, { target: { value: "123456789012345678901" } }); // 21 chars

    expect(getByTestId("error-name-0")).toBeDefined();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("4. 분류 칩 선택 시 layout.categoryShortcuts 에 반영된다", () => {
    const onChange = vi.fn();
    const shortcuts: CategoryShortcutGroup[] = [
      { name: "정수기", subCategories: [], fallbackQuery: "정수기" },
      { name: "공기청정기", subCategories: [], fallbackQuery: "공기청정기" },
      { name: "비데", subCategories: [], fallbackQuery: "비데" },
      { name: "매트리스", subCategories: [], fallbackQuery: "매트리스" },
    ];
    const { getByTestId } = render(<ShortcutsSettings shortcuts={shortcuts} onChange={onChange} />);
    const chip = getByTestId("shortcut-chip-0-정수기");
    fireEvent.click(chip);

    expect(onChange).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ name: "정수기", subCategories: ["정수기"] }),
      ])
    );
  });

  it("5. Finder 칩 선택 시 productFinder 에 반영된다", () => {
    const onChange = vi.fn();
    const { getByTestId } = render(<FinderSettings finder={DEFAULT_HOME_LAYOUT.productFinder} onChange={onChange} />);
    const chip = getByTestId("finder-chip-물-비데");
    fireEvent.click(chip);

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        needs: expect.objectContaining({
          물: expect.arrayContaining(["비데"]),
        }),
      })
    );
  });

  it("6. 미리보기 버튼 클릭 시 window.open 이 올바른 인자로 1회 호출된다", () => {
    const spy = vi.spyOn(window, "open").mockReturnValue({ focus: vi.fn() } as any);
    const { getByTestId } = render(
      <EditorTopBar saveStatus="saved" conflict={false} linkTestMode={false} isPresident
        onToggleLinkTest={vi.fn()} onOpenSortDrawer={vi.fn()} onRunCheck={vi.fn()} onOpenHistory={vi.fn()}
        onPublish={vi.fn()} onReload={vi.fn()} />
    );
    fireEvent.click(getByTestId("mobile-preview-btn"));

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith("/home-preview", "cowayHomePreview", "width=390,height=844");
    spy.mockRestore();
  });

  it("7. useHomePreviewSync: ready 수신 시 layout 전송하고 200ms 내 연속 변경은 1회만 전송한다", () => {
    vi.useFakeTimers();
    let currentLayout = DEFAULT_HOME_LAYOUT;
    const { rerender } = renderHook(({ layout }) => useHomePreviewSync(layout), {
      initialProps: { layout: currentLayout },
    });
    const channel = MockChannel.instances[0];

    act(() => {
      channel.emit("message", { data: { type: "ready" } });
    });
    expect(channel.postMessage).toHaveBeenCalledWith({ type: "layout", layout: currentLayout });

    channel.postMessage.mockClear();

    // 연속 3회 변경
    const l1 = { ...currentLayout, version: 2 };
    const l2 = { ...currentLayout, version: 3 };
    const l3 = { ...currentLayout, version: 4 };

    rerender({ layout: l1 });
    act(() => { vi.advanceTimersByTime(50); });
    rerender({ layout: l2 });
    act(() => { vi.advanceTimersByTime(50); });
    rerender({ layout: l3 });

    expect(channel.postMessage).not.toHaveBeenCalled();

    act(() => { vi.advanceTimersByTime(200); });
    expect(channel.postMessage).toHaveBeenCalledTimes(1);
    expect(channel.postMessage).toHaveBeenCalledWith({ type: "layout", layout: l3 });
  });
});
