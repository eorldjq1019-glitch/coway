// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConsentAccordion, type ConsentItem } from "@/components/ConsentAccordion";
import ApplyComplete from "./ApplyComplete";

const mockItems: ConsentItem[] = [
  { key: "privacy", required: true, label: "개인정보 수집 및 이용 동의", body: "개인정보 전문" },
  { key: "marketing", required: false, label: "광고성 정보 수신 동의", body: "광고성 전문" },
];

const mockCompletionQuery = vi.fn();
const mockSetLocation = vi.fn();

vi.mock("wouter", () => ({
  useLocation: () => ["", mockSetLocation],
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: {
        useQuery: () => ({ data: { kakaoChannelUrl: "https://kakao.test", applyContactMethods: ["전화", "카카오톡"] } }),
      },
      completion: {
        useQuery: (input: any, options: any) => {
          mockCompletionQuery(input, options);
          return {
            data: {
              preferredContactMethod: "전화",
              preferredTimeSlot: "14:00~16:00",
              assigneeName: "장팀장",
            },
            isLoading: false,
            isError: false,
          };
        },
      },
    },
  },
}));

describe("PL-JT1 Acceptance Tests", () => {
  beforeEach(() => {
    mockCompletionQuery.mockClear();
    mockSetLocation.mockClear();
    delete (window as any).location;
    (window as any).location = new URL("http://localhost/apply/complete?token=test-token");
  });

  afterEach(() => {
    cleanup();
  });

  describe("1. ConsentAccordion: 전체 동의 시 목록 펼침", () => {
    it("처음엔 목록이 접혀 있고 전체 동의 체크 시 펼쳐지며, 전체 해제 시 접히지 않는다", () => {
      const onChange = vi.fn();
      const { container, rerender } = render(
        <ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false }} onChange={onChange} />
      );

      const header = container.querySelector('[aria-controls="consent-items-list"]');
      const list = container.querySelector("#consent-items-list");
      expect(header?.getAttribute("aria-expanded")).toBe("false");
      expect(list?.className).toContain("max-h-0");

      const masterCheckbox = screen.getByLabelText("약관 전체 동의");
      fireEvent.click(masterCheckbox);

      expect(onChange).toHaveBeenCalledWith("privacy", true);
      expect(onChange).toHaveBeenCalledWith("marketing", true);

      // 전체 동의 상태로 갱신된 경우 목록이 펼쳐져 있어야 함
      expect(header?.getAttribute("aria-expanded")).toBe("true");
      expect(list?.className).toContain("max-h-[1200px]");

      // 전체 해제 토글 시
      rerender(<ConsentAccordion items={mockItems} values={{ privacy: true, marketing: true }} onChange={onChange} />);
      fireEvent.click(masterCheckbox);

      // 목록은 그대로 펼쳐져 있어야 함
      expect(header?.getAttribute("aria-expanded")).toBe("true");

      // 머리줄을 직접 클릭하면 접을 수 있어야 함
      if (header) fireEvent.click(header);
      expect(header?.getAttribute("aria-expanded")).toBe("false");
    });
  });

  describe("2. ApplyComplete: 장팀장렌탈 디자인 및 모달 스타일", () => {
    it("정상 접수 시 .lp, .lp-complete, 헤더(장팀장렌탈), .dm__ico, 단일 제목, dl 요약, 돌아가기 버튼을 렌더링하고 알약은 제거된다", () => {
      const { container } = render(<ApplyComplete />);

      // 바깥 클래스 확인
      const outer = container.querySelector(".lp.lp-legal.lp-complete");
      expect(outer).not.toBeNull();

      // 헤더 장팀장렌탈 확인
      const headerText = container.querySelector("header")?.textContent;
      expect(headerText).toContain("장팀장렌탈");

      // 완료 아이콘 확인
      const ico = container.querySelector(".dm__ico");
      expect(ico).not.toBeNull();
      expect(ico?.textContent).toContain("✓");

      // 제목 확인: 단일 문장, 접수 완료 알약 없음
      const headings = screen.getAllByRole("heading", { level: 1 });
      expect(headings).toHaveLength(1);
      expect(headings[0].textContent).toBe("상담 신청이 정상적으로 접수되었어요.");
      expect(screen.queryByText("접수 완료")).toBeNull();
      expect(screen.queryByText("상담 접수 완료")).toBeNull();

      // 요약(dl) 확인: 희망 상담 시간, 연락 방법
      const dl = container.querySelector("dl");
      expect(dl).not.toBeNull();
      expect(dl?.textContent).toContain("연락 방법");
      expect(dl?.textContent).toContain("전화");
      expect(dl?.textContent).toContain("희망 상담 시간");
      expect(dl?.textContent).toContain("14:00~16:00");

      // 소개 페이지로 돌아가기 버튼 확인
      const homeBtn = screen.getByRole("button", { name: "소개 페이지로 돌아가기" });
      expect(homeBtn).toBeDefined();
      expect(homeBtn.className).toContain("btn");
      expect(homeBtn.className).toContain("btn--primary");
      fireEvent.click(homeBtn);
      expect(mockSetLocation).toHaveBeenCalledWith("/");
    });
  });
});
