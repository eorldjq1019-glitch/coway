// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
Object.defineProperty(dom.window.document, "oninput", { value: () => {}, configurable: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
["HTMLElement", "HTMLInputElement", "Element", "Node", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent"]
  .forEach((k) => { (globalThis as any)[k] = (dom.window as any)[k]; });

import React from "react";
import { describe, it, expect, beforeEach, afterEach, beforeAll, vi } from "vitest";
import koDict from "../../locales/ko.json";

let currentRole = "president";
const mockMutate = vi.fn();

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, opts?: any) => (koDict as Record<string, string>)[key] || opts?.defaultValue || key,
  }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    admin: {
      me: {
        useQuery: () => ({ data: { role: currentRole }, isLoading: false }),
      },
    },
    hqReportExport: {
      create: {
        useMutation: (callbacks: any) => ({
          mutate: (vars: any) => {
            mockMutate(vars);
            callbacks?.onSuccess?.({
              url: "https://r2.example.com/hq-reports/test.xlsx",
              password: "test-password-16",
              count: 5,
              filename: "test.xlsx",
            });
          },
          isPending: false,
        }),
      },
    },
  },
}));

let render: any, fireEvent: any, cleanup: any, HqReportExportButton: any;

beforeAll(async () => {
  (globalThis as any).React = React;
  const rtl = await import("@testing-library/react");
  render = rtl.render;
  fireEvent = rtl.fireEvent;
  cleanup = rtl.cleanup;
  const mod = await import("./HqReportExportButton");
  HqReportExportButton = mod.HqReportExportButton;
});

describe("HqReportExportButton (HOTFIX15-C)", () => {
  beforeEach(() => {
    mockMutate.mockClear();
    document.body.innerHTML = "<div id='root'></div>";
  });

  afterEach(() => {
    cleanup?.();
    document.body.innerHTML = "";
  });

  it("팀장(manager) 계정에서는 본사 보고용 내보내기 버튼이 렌더링되지 않는다", () => {
    currentRole = "manager";
    const { queryByTestId } = render(React.createElement(HqReportExportButton));
    expect(queryByTestId("hq-report-export-btn")).toBeNull();
  });

  it("상담원(agent) 계정에서는 본사 보고용 내보내기 버튼이 렌더링되지 않는다", () => {
    currentRole = "agent";
    const { queryByTestId } = render(React.createElement(HqReportExportButton));
    expect(queryByTestId("hq-report-export-btn")).toBeNull();
  });

  it("사장(president) 계정에서는 본사 보고용 내보내기 버튼이 정상 렌더링된다", () => {
    currentRole = "president";
    const { getByTestId, getByText } = render(React.createElement(HqReportExportButton));
    expect(getByTestId("hq-report-export-btn")).toBeDefined();
    expect(getByText("본사 보고용 내보내기")).toBeDefined();
  });

  it("최고관리자(super_admin) 계정에서도 정상 렌더링된다", () => {
    currentRole = "super_admin";
    const { getByTestId } = render(React.createElement(HqReportExportButton));
    expect(getByTestId("hq-report-export-btn")).toBeDefined();
  });

  it("모달 열고 사유 입력 후 제출 시 mutation이 호출되고 결과 뷰가 표시된다", () => {
    currentRole = "president";
    const { getByTestId, getByPlaceholderText, getByText } = render(React.createElement(HqReportExportButton));
    fireEvent.click(getByTestId("hq-report-export-btn"));

    expect(getByText("본사 월간 보고용 암호화 내보내기")).toBeDefined();

    const reasonInput = getByPlaceholderText("예: 2026년 9월 정기 본사 제출용");
    fireEvent.change(reasonInput, { target: { value: "2026년 9월 정기 본사 제출용" } });

    fireEvent.click(getByText("암호화 XLSX 생성"));
    expect(mockMutate).toHaveBeenCalledWith(expect.objectContaining({
      reason: "2026년 9월 정기 본사 제출용",
    }));

    // Check result view
    expect(getByText("암호화 보고서 생성 완료")).toBeDefined();
    expect(getByText("test-password-16")).toBeDefined();
  });
});
