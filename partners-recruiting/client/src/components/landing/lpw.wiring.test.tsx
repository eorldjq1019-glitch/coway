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
  it("섹션 순서 #what → #steps → #calc → #compare → #reviews → #faq 이고(상담 구역 없음, PL-KK3) 푸터 개인정보처리방침 href /privacy", () => {
    const { container } = render(<Home />);

    const sections = Array.from(
      container.querySelectorAll("section[id], div[id]")
    ).map((el) => `#${el.id}`);

    // 순서: what -> steps -> calc -> compare -> reviews -> faq (상담 구역은 PL-KK3 에서 제거, 문의는 모달로만)
    const orderExpected = ["#what", "#steps", "#calc", "#compare", "#reviews", "#faq"];
    expect(sections.includes("#apply")).toBe(false);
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

  it("히어로·헤더 문의하기·모바일 상담 신청 탭을 누르면 시트(role=dialog 문의하기) 열림 (PL-KK3)", () => {
    render(<Home />);

    // 1. 히어로 "1분 무료 상담 문의" 클릭 시 시트 열림
    const heroBtn = screen.getByRole("button", { name: "1분 무료 상담 문의" });
    fireEvent.click(heroBtn);
    expect(screen.getByRole("dialog", { name: /문의하기/ })).toBeTruthy();

    // 닫기
    const closeBtn = screen.getByRole("button", { name: /닫기/ });
    fireEvent.click(closeBtn);
    expect(screen.queryByRole("dialog", { name: /문의하기/ })).toBeNull();

    // 2. 상담 구역은 없다(PL-KK3) — 헤더 "문의하기"와 모바일 "상담 신청" 탭도 시트를 연다
    expect(screen.queryByRole("button", { name: /간편 문의 남기기/ })).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "문의하기" }));
    expect(screen.getByRole("dialog", { name: /문의하기/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /닫기/ }));
    fireEvent.click(screen.getByRole("link", { name: "상담 신청" }));
    expect(screen.getByRole("dialog", { name: /문의하기/ })).toBeTruthy();
  });
});
