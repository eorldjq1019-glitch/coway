/** @vitest-environment jsdom */
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import { AdminInboxExportButton } from "./AdminInboxExportButton";
import koDict from "../../locales/ko.json";

let currentRole = "president";
let mockMutate = vi.fn();

vi.mock("@/lib/printCsvAsPdf", () => ({
  printCsvAsPdf: vi.fn(),
}));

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
          mutate: (...args: any[]) => mockMutate(...args),
          isPending: false,
        }),
      },
    },
  },
}));

describe("AdminInboxExportButton.sj1 tests (파트너 내보내기 UI 분기)", () => {
  beforeEach(() => {
    cleanup();
    mockMutate.mockClear();
    currentRole = "president";
  });

  it("source='partner' -> 새 문구, 4개 옵션, '전자상거래법' 문구 없음", () => {
    const { getByTestId, getByText, queryByText } = render(<AdminInboxExportButton source="partner" />);
    const btn = getByTestId("admin-inbox-export-btn");
    expect(btn.textContent).toContain("지원자 목록 엑셀 받기");

    fireEvent.click(btn);

    expect(getByText("장팀장렌탈 지원자 내보내기")).toBeDefined();
    expect(getByText("장팀장렌탈 지원자 목록을 내려받습니다. 주민등록번호는 제외되고, 내려받은 이력이 감사 로그에 남습니다.")).toBeDefined();
    expect(queryByText(/전자상거래법 5년 보존/)).toBeNull();

    expect(getByText("지원 상태")).toBeDefined();
    expect(getByText("지원 중")).toBeDefined();
    expect(getByText("승인 완료")).toBeDefined();
    expect(getByText("보류·탈락")).toBeDefined();
    expect(getByText("연락처·정산 계좌번호 전체 포함 (마스킹 해제)")).toBeDefined();
  });

  it("source 없음 -> 기존 문구(고객 모드) 및 '전자상거래법' 유지", () => {
    const { getByTestId, getByText, queryByText } = render(<AdminInboxExportButton />);
    const btn = getByTestId("admin-inbox-export-btn");
    expect(btn.textContent).toContain("고객 데이터 엑셀 받기");

    fireEvent.click(btn);

    expect(getByText("상담 기록 CSV 내보내기")).toBeDefined();
    expect(getByText("전자상거래법 5년 보존 규정에 따른 상담 기록을 다운로드합니다. 주민등록번호는 제외됩니다.")).toBeDefined();
    expect(queryByText("장팀장렌탈 지원자 내보내기")).toBeNull();
    expect(getByText("상담 상태")).toBeDefined();
    expect(getByText("연락처 마스킹 해제 (실제 번호 포함)")).toBeDefined();
  });
});
