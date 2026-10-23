import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import PartnerTools from "./PartnerTools";

let mockContentData: any[] = [];
let mockIsLoading = false;
let mockIsError = false;

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      content: {
        useQuery: () => ({
          data: mockContentData,
          isLoading: mockIsLoading,
          isError: mockIsError,
          refetch: vi.fn(),
        }),
      },
      config: {
        useQuery: () => ({
          data: { businessInfo: { companyName: "코웨이" } },
        }),
      },
    },
  },
}));

vi.mock("@/components/TextSizeControl", () => ({
  TextSizeControl: () => <div data-testid="text-size-control" />,
}));

describe("PartnerTools", () => {
  afterEach(() => {
    cleanup();
    mockContentData = [];
    mockIsLoading = false;
    mockIsError = false;
  });

  it("자가진단 문항 4개가 ul과 li로 각각 분리되어 렌더된다", () => {
    const { container } = render(<PartnerTools />);
    const list = container.querySelector(".assessment-list");
    expect(list?.tagName.toLowerCase()).toBe("ul");

    const items = list?.querySelectorAll("li.assessment-item") ?? [];
    expect(items.length).toBe(4);

    expect(screen.getByText("점수 0/4")).toBeDefined();
    const firstCheckbox = items[0]?.querySelector("input[type='checkbox']") as HTMLInputElement;
    expect(firstCheckbox).toBeDefined();

    fireEvent.click(firstCheckbox);
    expect(screen.getByText("점수 1/4")).toBeDefined();
  });

  it("교육 콘텐츠에 숫자만 있는 더미 데이터(11)가 들어오면 빈 상태 문구로 대체된다", () => {
    mockContentData = [
      { id: "test-1", title: "11", summary: "11", resourceUrl: null },
    ];

    render(<PartnerTools />);
    // "11" 텍스트가 표시되지 않고 empty 문구가 표시되어야 함
    expect(screen.queryByText("11")).toBeNull();
    const emptyMsg = screen.getAllByText(/운영자가 콘텐츠를 준비하고 있어요/);
    expect(emptyMsg.length).toBeGreaterThan(0);
  });

  it("유효한 제목이 있는 교육 콘텐츠는 정상적으로 항목 제목이 렌더된다", () => {
    mockContentData = [
      { id: "edu-1", title: "신규 파트너를 위한 온보딩 교육", summary: "기초 가이드입니다.", resourceUrl: "https://example.com" },
    ];

    render(<PartnerTools />);
    const titleEls = screen.getAllByText("신규 파트너를 위한 온보딩 교육");
    expect(titleEls.length).toBeGreaterThan(0);
  });

  it("EN 토글 버튼이 렌더되지 않고 제목 em 요소가 존재한다", () => {
    const { container } = render(<PartnerTools />);
    expect(screen.queryByRole("button", { name: /Switch to English/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /한국어로 전환/i })).toBeNull();
    expect(container.querySelector(".locale-toggle")).toBeNull();

    const em = container.querySelector(".tools-hero em");
    expect(em).not.toBeNull();
    expect(em?.textContent).toContain("공식대리점 활동 도구");
  });
});
