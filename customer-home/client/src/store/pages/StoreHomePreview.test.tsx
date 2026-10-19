// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, act } from "@testing-library/react";
import { StoreHomePreview } from "./StoreHomePreview";
import { DEFAULT_HOME_LAYOUT } from "@shared/homeLayout";
import { HOME_PREVIEW_TEXT } from "./homePreviewTexts";

const mockStoreHomeContent = vi.fn();
vi.mock("../StoreHomeContent", () => ({
  StoreHomeContent: (props: any) => {
    mockStoreHomeContent(props);
    return (
      <div
        data-testid="store-home-content"
        data-has-layout={props.layout ? "true" : "false"}
      >
        {props.layout ? "Draft Layout" : "Published Layout"}
      </div>
    );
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
  static reset() {
    MockChannel.instances = [];
  }

  postMessage = vi.fn();

  addEventListener(type: string, listener: (event: any) => void) {
    if (!this.listeners[type]) this.listeners[type] = [];
    this.listeners[type].push(listener);
  }

  removeEventListener(type: string, listener: (event: any) => void) {
    if (this.listeners[type]) {
      this.listeners[type] = this.listeners[type].filter((l) => l !== listener);
    }
  }

  emit(type: string, event: any) {
    this.listeners[type]?.forEach((l) => l(event));
  }

  close = vi.fn(() => {
    this.closed = true;
  });
}

describe("StoreHomePreview", () => {
  beforeEach(() => {
    MockChannel.reset();
    mockStoreHomeContent.mockClear();
    vi.stubGlobal("BroadcastChannel", MockChannel);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("1. 메시지 수신 전에는 게시본을 렌더링하고 ready 메시지를 전송한다", () => {
    const { getByTestId, getByText } = render(<StoreHomePreview />);

    expect(MockChannel.instances.length).toBe(1);
    expect(MockChannel.instances[0].postMessage).toHaveBeenCalledWith({ type: "ready" });

    expect(getByTestId("store-home-content").getAttribute("data-has-layout")).toBe("false");
    expect(getByText(HOME_PREVIEW_TEXT.banner)).toBeDefined();
    expect(mockStoreHomeContent).toHaveBeenLastCalledWith({ layout: undefined });
  });

  it("2. layout 메시지 수신 시 초안 layout 순서로 갱신 렌더링한다", () => {
    render(<StoreHomePreview />);
    const channel = MockChannel.instances[0];

    const draftLayout = {
      ...DEFAULT_HOME_LAYOUT,
      sections: [{ id: "hero", visible: true }],
    };

    act(() => {
      channel.emit("message", {
        data: {
          type: "layout",
          layout: draftLayout,
        },
      });
    });

    expect(mockStoreHomeContent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        layout: expect.objectContaining({
          sections: expect.arrayContaining([
            expect.objectContaining({ id: "hero", visible: true }),
          ]),
        }),
      })
    );
  });

  it("3. 잘못된 형식의 메시지는 무시하고 기존 상태를 유지한다", () => {
    render(<StoreHomePreview />);
    const channel = MockChannel.instances[0];

    act(() => {
      channel.emit("message", { data: null });
      channel.emit("message", { data: { type: "unknown" } });
      channel.emit("message", { data: { type: "layout", layout: "not-an-object" } });
    });

    expect(mockStoreHomeContent).toHaveBeenLastCalledWith({ layout: undefined });
  });

  it("4. noindex 메타 태그가 존재한다", () => {
    render(<StoreHomePreview />);
    const meta = document.querySelector('meta[name="robots"]');
    expect(meta).not.toBeNull();
    expect(meta?.getAttribute("content")).toBe("noindex");
  });

  it("5. 언마운트 시 BroadcastChannel 을 닫는다", () => {
    const { unmount } = render(<StoreHomePreview />);
    const channel = MockChannel.instances[0];
    expect(channel.closed).toBe(false);

    unmount();

    expect(channel.close).toHaveBeenCalledTimes(1);
    expect(channel.closed).toBe(true);
  });
});
