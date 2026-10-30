// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import {
  DEFAULT_HERO_EYEBROW,
  DEFAULT_HERO_HEADLINE,
  DEFAULT_HERO_STAT_LINE,
} from "./heroCopy";
import { HeroExplainer } from "./HeroExplainer";
import { HeroScrollSequence } from "./HeroScrollSequence";
import { HeroCollage } from "./HeroCollage";
import { WalletCard } from "./WalletCard";
import ApplyComplete from "../pages/ApplyComplete";

vi.mock("wouter", () => ({
  Link: ({ href, children, ...props }: any) => <a href={href} {...props}>{children}</a>,
  useLocation: () => ["", vi.fn()],
  useSearch: () => "",
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: { useQuery: () => ({ data: null }) },
      track: { useMutation: () => ({ mutate: vi.fn() }) },
      heroSlides: { useQuery: () => ({ data: null }) },
      completion: { useQuery: () => ({ data: null }) },
    },
  },
}));

vi.mock("@/lib/attribution", () => ({
  getAttributionData: () => ({}),
}));

describe("PL-HK3 Acceptance Tests", () => {
  it("1. heroCopy has updated default copies", () => {
    expect(DEFAULT_HERO_EYEBROW).toBe("가전렌탈 세컨드잡");
    expect(DEFAULT_HERO_HEADLINE).toBe("약정 끝난 정수기,\n소개만 해도 수수료.");
    expect(DEFAULT_HERO_STAT_LINE).toBe(
      "내가 소개한 고객이 렌탈 계약을 하면 그 건의 수수료를 받아요.\n제품 설명과 계약 접수는 담당자와 전용 앱이 도와드려요."
    );
  });

  it("1-1. HeroExplainer does not contain sentence (가), contains (나) and (다)", () => {
    render(<HeroExplainer />);
    expect(
      screen.queryByText(/코웨이 렌탈이 필요한 지인을 소개하고, 계약이 되면 건마다 수수료를 받는 부업이에요\./)
    ).toBeNull();
    expect(
      screen.getByText(/가입비·교육비 0원 · 제품 구매나 실적 의무 없음/)
    ).toBeDefined();
    expect(screen.getByText(/\* 자세한 조건은 상담 시 안내/)).toBeDefined();
  });

  it("2. HeroScrollSequence and HeroCollage do not render portal link", () => {
    const { container: scrollContainer } = render(<HeroScrollSequence />);
    expect(
      scrollContainer.querySelector('a[href="/customer"]')
    ).toBeNull();
    expect(scrollContainer.textContent).not.toContain("이미 세컨드잡 회원이신가요? 포털 →");

    const { container: collageContainer } = render(<HeroCollage />);
    expect(
      collageContainer.querySelector('a[href="/customer"]')
    ).toBeNull();
    expect(collageContainer.textContent).not.toContain("이미 세컨드잡 회원이신가요? 포털 →");
  });

  it("2-1. ApplyComplete does not render customer portal button or href", () => {
    const { container } = render(<ApplyComplete />);
    expect(container.querySelector('a[href^="/customer"]')).toBeNull();
    expect(container.textContent).not.toContain("신청 상태·활동 체크리스트 확인하기");
  });

  it("4. WalletCard renders updated calculation button text", () => {
    const { container } = render(<WalletCard />);
    const link = container.querySelector('a[href="#income-simulator"]');
    expect(link).not.toBeNull();
    expect(link?.textContent?.trim()).toBe("나는 한 달에 얼마 받을까? 계산해 보기 ↓");
    expect(container.textContent).not.toContain("내 조건으로 계산해 보기 ↓");
  });
});
