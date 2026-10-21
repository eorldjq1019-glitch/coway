// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost/" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).location = dom.window.location;
(globalThis as any).localStorage = dom.window.localStorage;
(globalThis as any).addEventListener = dom.window.addEventListener.bind(dom.window);
(globalThis as any).removeEventListener = dom.window.removeEventListener.bind(dom.window);
(globalThis as any).dispatchEvent = dom.window.dispatchEvent.bind(dom.window);
Object.defineProperty(dom.window.document, "oninput", { value: () => {}, configurable: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
["HTMLElement", "HTMLInputElement", "Element", "Node", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent"]
  .forEach((k) => { (globalThis as any)[k] = (dom.window as any)[k]; });

import React from "react";
(globalThis as any).React = React;

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { MaintenanceScreen } from "./MaintenanceScreen";

const mockUseFeatureFlags = vi.fn();
vi.mock("../hooks/useFeatureFlags", () => ({
  useFeatureFlags: () => mockUseFeatureFlags(),
}));

vi.mock("../store/pages/StoreHome", () => ({
  default: () => <div data-testid="store-home">StoreHome</div>,
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({ t: (k: string) => k }),
}));

vi.mock("../hooks/useReferralAttribution", () => ({
  useReferralAttribution: vi.fn(),
}));

vi.mock("../lib/track", () => ({
  track: vi.fn(),
}));

import CustomerApp from "../CustomerApp";

describe("MaintenanceScreen", () => {
  beforeEach(() => {
    cleanup();
    document.body.innerHTML = "<div id='root'></div>";
    vi.clearAllMocks();
  });

  it("단독 렌더: 기본 점검 안내 문구 표시", () => {
    const { getByText, queryByTestId } = render(<MaintenanceScreen />);
    expect(getByText("현재 점검 중입니다")).toBeTruthy();
    expect(getByText("잠시 후 다시 접속해 주세요.")).toBeTruthy();
    expect(queryByTestId("maintenance-admin-notice")).toBeNull();
  });

  it("관리자 렌더: 개발자 점검 해제 안내 문구 추가 표시", () => {
    const { getByText } = render(<MaintenanceScreen role="agent" />);
    expect(getByText("개발자가 점검을 해제하면 다시 이용할 수 있습니다.")).toBeTruthy();
  });

  it("CustomerApp: isEmergency=true 일 때 점검 문구를 렌더하고 홈을 렌더하지 않음", () => {
    mockUseFeatureFlags.mockReturnValue({
      isEmergency: true,
      flags: [],
      flagRecord: {},
      isEnabled: () => false,
      getMessage: () => "",
      isLoading: false,
    });

    const { getByText, queryByTestId } = render(<CustomerApp />);
    expect(getByText("현재 점검 중입니다")).toBeTruthy();
    expect(queryByTestId("store-home")).toBeNull();
  });

  it("CustomerApp: isEmergency=false 일 때 점검 문구를 렌더하지 않음", () => {
    mockUseFeatureFlags.mockReturnValue({
      isEmergency: false,
      flags: [],
      flagRecord: {},
      isEnabled: () => true,
      getMessage: () => "",
      isLoading: false,
    });

    const { queryByText } = render(<CustomerApp />);
    expect(queryByText("현재 점검 중입니다")).toBeNull();
  });
});
