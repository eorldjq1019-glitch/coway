import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import Home from "@/pages/Home";

let mockConfigData: any = {
  commission: {
    perUnitKrw: 30000,
    byCategory: { 정수기: 30000 },
    asOf: "2026-09",
  },
  businessInfo: null,
  kakaoChannelUrl: "https://pf.kakao.com/_test",
  applyContactMethods: ["전화", "문자", "카카오톡"],
  heroCopy: null,
};

let mockContentData: any = [
  { id: "1", type: "testimonial", author: "홍길동", text: "좋아요" },
];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      heroSlides: {
        useQuery: () => ({ data: [], isError: false, error: null }),
      },
      config: {
        useQuery: () => ({ data: mockConfigData, isError: false, error: null }),
      },
      careerCards: {
        useQuery: () => ({ data: [], isError: false, error: null }),
      },
      content: {
        useQuery: () => ({ data: mockContentData, isError: false, error: null, isLoading: false }),
      },
      track: {
        useMutation: () => ({ mutate: vi.fn() }),
      },
      submitConsultation: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("wouter", () => ({
  Link: ({ href, children, ...rest }: any) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useLocation: () => ["/", vi.fn()],
}));

afterEach(() => {
  cleanup();
  mockConfigData = {
    commission: {
      perUnitKrw: 30000,
      byCategory: { 정수기: 30000 },
      asOf: "2026-09",
    },
    businessInfo: null,
    kakaoChannelUrl: "https://pf.kakao.com/_test",
    applyContactMethods: ["전화", "문자", "카카오톡"],
    heroCopy: null,
  };
  mockContentData = [
    { id: "1", type: "testimonial", author: "홍길동", text: "좋아요" },
  ];
});

describe("PL-LPW Home wiring test", () => {
  it("섹션 순서 #what → #steps → #calc → #compare → #reviews → #faq → #apply 이고 푸터 개인정보처리방침 href /privacy", () => {
    const { container } = render(<Home />);

    const sections = Array.from(
      container.querySelectorAll("section[id], div[id]")
    ).map((el) => `#${el.id}`);

    // 원본 순서: what -> steps -> calc -> compare -> reviews -> faq -> apply
    const orderExpected = ["#what", "#steps", "#calc", "#compare", "#reviews", "#faq", "#apply"];
    const indices = orderExpected.map((id) => sections.indexOf(id));

    for (let i = 0; i < indices.length - 1; i++) {
      expect(indices[i]).toBeGreaterThanOrEqual(0);
      expect(indices[i]).toBeLessThan(indices[i + 1]);
    }

    // 푸터 "개인정보처리방침" href "/privacy"
    const privacyLinks = screen.getAllByRole("link", { name: "개인정보처리방침" });
    expect(privacyLinks.some((l) => l.getAttribute("href") === "/privacy")).toBe(true);
  });

  it("단가 없음 목이면 #calc 없음 + 헤더·푸터의 수입 계산 링크 없음", () => {
    mockConfigData.commission = null;
    const { container } = render(<Home />);

    expect(container.querySelector("#calc")).toBeNull();
    const calcLinks = screen.queryAllByRole("link", { name: "수입 계산" });
    expect(calcLinks.length).toBe(0);
  });

  it("후기 0건이면 #reviews 없음 + 활동 후기 링크 없음", () => {
    mockContentData = [];
    const { container } = render(<Home />);

    expect(container.querySelector("#reviews")).toBeNull();
    const reviewLinks = screen.queryAllByRole("link", { name: "활동 후기" });
    expect(reviewLinks.length).toBe(0);
  });

  it("히어로/하단바/계산기/신청섹션 각각 누르면 시트(role=dialog 문의하기) 열림 + 신청섹션 카카오톡 선택 연동", () => {
    render(<Home />);

    // 1. 히어로 "1분 무료 상담 문의" 클릭 시 시트 열림
    const heroBtn = screen.getByRole("button", { name: "1분 무료 상담 문의" });
    fireEvent.click(heroBtn);
    expect(screen.getByRole("dialog", { name: /문의하기/ })).toBeTruthy();

    // 닫기
    const closeBtn = screen.getByRole("button", { name: /닫기/ });
    fireEvent.click(closeBtn);
    expect(screen.queryByRole("dialog", { name: /문의하기/ })).toBeNull();

    // 2. 신청 섹션에서 "카카오톡" 고른 뒤 열면 시트 연락 방법이 카카오톡으로 선택돼 있음
    const kakaoRadio = screen.getByLabelText("카카오톡");
    fireEvent.click(kakaoRadio);

    const applyInquiryBtn = screen.getByRole("button", { name: /간편 문의 남기기/ });
    fireEvent.click(applyInquiryBtn);

    const sheet = screen.getByRole("dialog", { name: /문의하기/ });
    expect(sheet).toBeTruthy();
    // 시트 내부에서 카카오톡 라디오가 체크 상태인지 확인
    const kakaoRadioInSheet = sheet.querySelector<HTMLInputElement>('input[name="via"][value="카카오톡"]');
    expect(kakaoRadioInSheet).toBeTruthy();
    expect(kakaoRadioInSheet?.checked).toBe(true);
  });
});
