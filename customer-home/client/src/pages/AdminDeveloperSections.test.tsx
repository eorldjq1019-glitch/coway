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
import fs from "fs";
import path from "path";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      products: { adminList: { invalidate: vi.fn() } },
      settlementPolicy: { state: { invalidate: vi.fn() }, history: { invalidate: vi.fn() } },
    }),
    settlementPolicy: {
      state: { useQuery: () => ({ data: { state: "not_started" } }) },
      history: { useQuery: () => ({ data: [] }) },
      setMode: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    systemConfigs: {
      exportStaticSnapshot: { useMutation: () => ({ mutateAsync: vi.fn() }) },
      getRetentionPolicy: { useQuery: () => ({ data: { retentionMonths: 60 } }) },
      updateRetentionPolicy: { useMutation: () => ({ mutate: vi.fn() }) },
      save: { useMutation: () => ({ mutate: vi.fn() }) },
      get: { useQuery: () => ({ data: null }) },
    },
    scaleThresholds: {
      get: { useQuery: () => ({ data: null }) },
    },
  },
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({ t: (_k: string, opts?: any) => opts?.defaultValue || _k }),
}));

vi.mock("./AdminSystem", () => ({
  SystemOperationsForm: () => <div data-testid="system-operations-form">SystemOperationsForm</div>,
}));

vi.mock("@/components/admin/AdminRetentionCard", () => ({
  AdminRetentionCard: () => <div data-testid="retention-card">AdminRetentionCard</div>,
}));

vi.mock("@/components/admin/ScaleThresholdsCard", () => ({
  ScaleThresholdsCard: () => <div data-testid="scale-thresholds-card">ScaleThresholdsCard</div>,
}));

vi.mock("@/components/admin/CatalogSeedButton", () => ({
  CatalogSeedButton: () => <button type="button">시드</button>,
}));

import { SafetySection } from "./AdminDeveloperSections";

describe("AdminDeveloperSections - SafetySection", () => {
  beforeEach(() => {
    cleanup();
    document.body.innerHTML = "<div id='root'></div>";
    vi.clearAllMocks();
  });

  it("SafetySection 렌더 시 '제품군 단가 시작' 버튼이 존재", () => {
    const { getByText } = render(<SafetySection />);
    const btn = getByText("제품군 단가 시작");
    expect(btn).toBeTruthy();
    expect(btn.tagName.toLowerCase()).toBe("button");
  });

  it("기능 구역은 홈 영상 패널을 다시 그리지 않는다(외부 섹션 설정에만 둔다)", () => {
    const devSrc = fs.readFileSync(path.resolve(__dirname, "AdminDeveloperSections.tsx"), "utf-8");
    expect(devSrc).not.toContain("AdminHomeVideoPanel");
    const extSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/admin/home-editor/ExternalSectionSettings.tsx"),
      "utf-8"
    );
    expect(extSrc).toContain("AdminHomeVideoPanel");
  });
});
