/** @vitest-environment jsdom */
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import { AdminInboxExportButton } from "./AdminInboxExportButton";

let currentRole = "president";
let mockMutate = vi.fn();
let lastMutationCallbacks: any = null;

const mockPrintCsvAsPdf = vi.fn();
vi.mock("@/lib/printCsvAsPdf", () => ({
  printCsvAsPdf: (...args: any[]) => mockPrintCsvAsPdf(...args),
}));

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
        useMutation: (callbacks?: any) => {
          lastMutationCallbacks = callbacks;
          return {
            mutate: (...args: any[]) => mockMutate(...args),
            isPending: false,
          };
        },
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

describe("AdminInboxExportButton (HOTFIX13-B & PX1)", () => {
  beforeEach(() => {
    cleanup();
    document.body.innerHTML = "<div id='root'></div>";
    vi.clearAllMocks();
    (globalThis as any).URL.createObjectURL = vi.fn(() => "blob:mock-url");
    (globalThis as any).URL.revokeObjectURL = vi.fn();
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

  it("버튼 클릭 시 내보내기 설정 모달(날짜, 상태, 마스킹 해제, 형식 선택)이 노출된다", () => {
    currentRole = "president";
    const { getByTestId, getByText } = render(<AdminInboxExportButton />);
    const btn = getByTestId("admin-inbox-export-btn");
    fireEvent.click(btn);

    expect(getByText("상담 기록 CSV 내보내기")).toBeDefined();
    expect(getByText("연락처 마스킹 해제 (실제 번호 포함)")).toBeDefined();
    expect(getByText("엑셀(CSV)")).toBeDefined();
    expect(getByText("PDF로 저장")).toBeDefined();
    expect(getByText("다운로드")).toBeDefined();
  });

  it("엑셀(기본값) 선택 시 mutate 호출 후 성공 시 Blob 다운로드가 수행된다", () => {
    currentRole = "president";
    const { getByTestId, getByPlaceholderText } = render(<AdminInboxExportButton />);
    fireEvent.click(getByTestId("admin-inbox-export-btn"));

    const reasonInput = getByPlaceholderText("내보내기 사유를 입력하세요 (최소 5자)");
    fireEvent.change(reasonInput, { target: { value: "고객 관리 통계 검토" } });

    fireEvent.click(getByTestId("admin-inbox-export-dialog-submit"));

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        reason: "고객 관리 통계 검토",
        includeContact: false,
      })
    );

    // onSuccess 콜백 시뮬레이션
    lastMutationCallbacks.onSuccess({
      csv: "이름,전화번호\n홍길동,010-1234-5678",
      fileName: "test.csv",
    });

    expect((globalThis as any).URL.createObjectURL).toHaveBeenCalled();
    expect(mockPrintCsvAsPdf).not.toHaveBeenCalled();
  });

  it("PDF 선택 시 같은 입력으로 mutate가 1회 호출되고 Blob 다운로드 없이 printCsvAsPdf가 호출된다", () => {
    currentRole = "president";
    const { getByTestId, getByText, getByPlaceholderText } = render(<AdminInboxExportButton />);
    fireEvent.click(getByTestId("admin-inbox-export-btn"));

    // PDF 라디오 버튼 선택
    fireEvent.click(getByText("PDF로 저장"));

    const reasonInput = getByPlaceholderText("내보내기 사유를 입력하세요 (최소 5자)");
    fireEvent.change(reasonInput, { target: { value: "업무 보고용 출력" } });

    fireEvent.click(getByTestId("admin-inbox-export-dialog-submit"));

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        reason: "업무 보고용 출력",
        includeContact: false,
      })
    );

    // onSuccess 콜백 시뮬레이션
    lastMutationCallbacks.onSuccess({
      csv: "이름,전화번호\n김철수,010-9876-5432",
      fileName: "test.csv",
    });

    expect(mockPrintCsvAsPdf).toHaveBeenCalledTimes(1);
    expect(mockPrintCsvAsPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "고객 상담 데이터",
        csvText: "이름,전화번호\n김철수,010-9876-5432",
      })
    );
    expect((globalThis as any).URL.createObjectURL).not.toHaveBeenCalled();
  });
});
