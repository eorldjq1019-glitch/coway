// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
for (const k of ["window", "document", "HTMLElement", "Element", "Node", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent", "HTMLInputElement", "HTMLButtonElement"]) {
  (globalThis as any)[k] = (dom.window as any)[k];
}

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import { AdminInboxExportButton } from "./AdminInboxExportButton";

let currentRole = "president";

import koDict from "../../locales/ko.json";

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
    consultationsExport: {
      exportCsv: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
    },
    featureFlags: {
      publicFlags: {
        useQuery: () => ({
          data: { isEmergency: false, flags: [] },
          isLoading: false,
        }),
      },
    },
  },
}));

describe("AdminInboxExportButton (HOTFIX13-B)", () => {
  beforeEach(() => {
    cleanup();
    document.body.innerHTML = "<div id='root'></div>";
  });

  it("팀장(manager) 계정에서는 CSV 내보내기 버튼이 렌더링되지 않는다", () => {
    currentRole = "manager";
    const { queryByTestId } = render(<AdminInboxExportButton />);
    expect(queryByTestId("admin-inbox-export-btn")).toBeNull();
  });

  it("상담원(agent) 계정에서는 CSV 내보내기 버튼이 렌더링되지 않는다", () => {
    currentRole = "agent";
    const { queryByTestId } = render(<AdminInboxExportButton />);
    expect(queryByTestId("admin-inbox-export-btn")).toBeNull();
  });

  it("사장(president) 계정에서는 CSV 내보내기 버튼이 정상 렌더링된다", () => {
    currentRole = "president";
    const { getByTestId, getByText } = render(<AdminInboxExportButton />);
    expect(getByTestId("admin-inbox-export-btn")).toBeDefined();
    expect(getByText("고객 데이터 엑셀 받기")).toBeDefined();
  });

  it("최고관리자(super_admin) 계정에서도 CSV 내보내기 버튼이 정상 렌더링된다", () => {
    currentRole = "super_admin";
    const { getByTestId } = render(<AdminInboxExportButton />);
    expect(getByTestId("admin-inbox-export-btn")).toBeDefined();
  });

  it("버튼 클릭 시 내보내기 설정 모달(날짜, 상태, 마스킹 해제)이 노출된다", () => {
    currentRole = "president";
    const { getByTestId, getByText, queryByText } = render(<AdminInboxExportButton />);
    const btn = getByTestId("admin-inbox-export-btn");
    fireEvent.click(btn);

    expect(getByText("상담 기록 CSV 내보내기")).toBeDefined();
    expect(getByText("연락처 마스킹 해제 (실제 번호 포함)")).toBeDefined();
    expect(getByText("다운로드")).toBeDefined();
  });
});
