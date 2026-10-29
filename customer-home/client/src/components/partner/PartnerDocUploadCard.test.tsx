// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { PartnerDocUploadCard } from "./PartnerDocUploadCard";

const mockUseQuery = vi.fn();
const mockUseMutation = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    partnerPortal: {
      docs: {
        useQuery: (...args: any[]) => mockUseQuery(...args),
      },
      uploadDoc: {
        useMutation: (...args: any[]) => mockUseMutation(...args),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

describe("PartnerDocUploadCard", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });
  it("서버 오류(플래그 꺼짐) 시 카드 제목과 준비 중 안내가 보이고 업로드 기능은 없다", () => {
    mockUseQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      isFetching: false,
    });
    mockUseMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });

    render(<PartnerDocUploadCard token="tok-1" />);
    expect(screen.getByText("서류 제출")).toBeDefined();
    expect(screen.getByText(/서류 제출은 아직 준비 중이에요/)).toBeDefined();
    expect(screen.queryByText("서류 제출하기")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("정상 로드 시 안내 문구, 종류 선택, 제출 목록이 표시된다", () => {
    mockUseQuery.mockReturnValue({
      data: [
        {
          id: "d1",
          partnerId: "p1",
          docType: "id_card",
          status: "submitted",
          uploadedAt: new Date("2026-10-24T12:00:00Z"),
        },
        {
          id: "d2",
          partnerId: "p1",
          docType: "bank_book",
          status: "rejected",
          rejectionReason: "통장 식별 불가",
          uploadedAt: new Date("2026-10-24T12:00:00Z"),
        },
      ],
      isLoading: false,
      isError: false,
      isFetching: false,
    });
    mockUseMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });

    render(<PartnerDocUploadCard token="tok-1" />);

    expect(screen.getByText("서류 제출")).toBeDefined();
    expect(screen.getByText(/신분증은 주민등록번호 뒷자리를 가리고 올려 주세요/)).toBeDefined();
    expect(screen.getByText("확인 중")).toBeDefined();
    expect(screen.getByText("반려")).toBeDefined();
    expect(screen.getByText(/통장 식별 불가/)).toBeDefined();
  });
});
