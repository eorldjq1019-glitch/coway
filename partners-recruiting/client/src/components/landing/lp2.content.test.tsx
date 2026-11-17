// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LandingReviews } from "./LandingReviews";
import { LandingFaq } from "./LandingFaq";
import { LandingApply } from "./LandingApply";

let mockTestimonials: any[] | null = null;
let mockFaqs: any[] | null = null;
let mockConfigData: any = {};
const mockTrack = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      content: {
        useQuery: (input: { type: string }) => {
          if (input.type === "testimonial") {
            return { data: mockTestimonials, isLoading: false };
          }
          if (input.type === "faq") {
            return { data: mockFaqs, isLoading: false };
          }
          return { data: null, isLoading: false };
        },
      },
      config: {
        useQuery: () => ({ data: mockConfigData, isLoading: false }),
      },
      track: {
        useMutation: () => ({ mutate: mockTrack }),
      },
    },
  },
}));

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({ referralCode: "REF-TEST" }),
  getVisitorId: () => "visitor-content",
}));

describe("Landing Content Components (PL-LP2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTestimonials = null;
    mockFaqs = null;
    mockConfigData = {};
  });

  afterEach(cleanup);

  describe("LandingReviews", () => {
    it("renders null when testimonials list is empty or null", () => {
      mockTestimonials = [];
      const { container } = render(<LandingReviews />);
      expect(container.firstChild).toBeNull();
    });

    it("renders cards with name, quote, role, asOf, and does NOT render sample badge or stars", () => {
      mockTestimonials = [
        { id: "1", name: "김철수", quote: "첫 달부터 바로 수수료를 정산받았어요.", role: "30대 직장인", asOf: "2026-09" },
        { id: "2", name: "이영희", quote: "주변 지인들에게 추천하기 좋습니다.", role: "40대 프리랜서" },
      ];
      const { container } = render(<LandingReviews />);
      expect(container.querySelectorAll(".rcard")).toHaveLength(2);
      expect(container.textContent).toContain("김철수");
      expect(container.textContent).toContain("첫 달부터 바로 수수료를 정산받았어요.");
      expect(container.textContent).toContain("30대 직장인");
      expect(container.textContent).toContain("2026-09");
      expect(container.textContent).not.toContain("예시 후기");
      expect(container.textContent).not.toContain("별점");
      expect(container.querySelectorAll(".stars")).toHaveLength(0);
    });
  });

  describe("LandingFaq", () => {
    it("uses faqFallback when admin faq is empty, displays first item, opens answer on click", () => {
      mockFaqs = [];
      const { container } = render(<LandingFaq />);
      const details = container.querySelectorAll("details");
      expect(details.length).toBeGreaterThanOrEqual(8);
      const firstSummary = details[0].querySelector("summary");
      expect(firstSummary?.textContent).toContain("돈을 내야 하나요?");

      // 클릭 시 펼침 상태 확인
      expect(details[0].open).toBe(false);
      fireEvent.click(firstSummary!);
      expect(details[0].open).toBe(true);
      expect(details[0].textContent).toContain("가입비·교육비는 0원");
    });
  });

  describe("LandingApply", () => {
    it("respects enabled contact methods and handles onInquiry with selected method", () => {
      const onInquiry = vi.fn();
      mockConfigData = {
        applyContactMethods: ["전화", "문자", "카카오톡"],
        kakaoChannelUrl: "https://pf.kakao.com/_xxxx",
      };

      const { container } = render(<LandingApply onInquiry={onInquiry} />);

      // 전화/문자/카카오 라디오 있음
      expect(container.querySelector('input[type="radio"][value="phone"]')).not.toBeNull();
      expect(container.querySelector('input[type="radio"][value="sms"]')).not.toBeNull();
      expect(container.querySelector('input[type="radio"][value="kakao"]')).not.toBeNull();

      // 문의 남기기 버튼 클릭 시 onInquiry("전화") 호출
      const inquiryBtn = container.querySelector(".stripe") as HTMLButtonElement;
      fireEvent.click(inquiryBtn);
      expect(onInquiry).toHaveBeenCalledWith("전화");

      // 카카오 채널 버튼이 보이고 클릭 시 track 호출
      const kakaoBtn = container.querySelector("#kakaoGo") as HTMLAnchorElement;
      expect(kakaoBtn).not.toBeNull();
      fireEvent.click(kakaoBtn);
      expect(mockTrack).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: "kakao_click" })
      );

      // 랜딩에는 상담 신청서(/apply)로 가는 링크가 없다 — 문의는 모달로만 (PL-KK2)
      expect(container.querySelector("#applyGo")).toBeNull();
      expect(container.querySelector('a[href="/apply"]')).toBeNull();
    });

    it("hides kakao button if kakaoChannelUrl is not provided", () => {
      mockConfigData = { kakaoChannelUrl: null, applyContactMethods: ["전화", "문자", "카카오톡"] };
      const { container } = render(<LandingApply onInquiry={vi.fn()} />);
      expect(container.querySelector("#kakaoGo")).toBeNull();
    });

    it("hides kakao button if applyContactMethods excludes kakao", () => {
      mockConfigData = {
        kakaoChannelUrl: "https://pf.kakao.com/_sample",
        applyContactMethods: ["전화", "문자"],
      };
      const { container } = render(<LandingApply onInquiry={vi.fn()} />);
      expect(container.querySelector("#kakaoGo")).toBeNull();
    });
  });
});
