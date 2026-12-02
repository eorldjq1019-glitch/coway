// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import { HeroExplainer } from "./HeroExplainer";
import { fallbackFaqs } from "@/data/faqFallback";
import Apply from "@/pages/Apply";

vi.mock("wouter", () => ({
  useLocation: () => ["", vi.fn()],
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      submitConsultation: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      track: { useMutation: () => ({ mutate: vi.fn() }) },
      config: { useQuery: () => ({ data: null }) },
    },
  },
}));

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({ referralCode: "" }),
  getVisitorId: () => "test-visitor-id",
  isReferralVerified: () => false,
}));

vi.mock("@/components/TextSizeControl", () => ({
  TextSizeControl: () => <div data-testid="text-size-control" />,
}));

vi.mock("@/components/SiteFooter", () => ({
  SiteFooter: () => <div data-testid="site-footer" />,
}));

describe("PL-HK2 hk2.test.tsx", () => {
  it("HeroExplainer 두 문장·각주 렌더", () => {
    render(<HeroExplainer />);
    expect(screen.queryByText("코웨이 렌탈이 필요한 지인을 소개하고, 계약이 되면 건마다 수수료를 받는 부업이에요.")).toBeNull();
    expect(screen.getByText("가입비·교육비 0원 · 제품 구매나 실적 의무 없음")).toBeDefined();
    expect(screen.getByText("* 자세한 조건은 상담 시 안내")).toBeDefined();
  });

  it("fallbackFaqs 첫 3개 id 순서 faq-cost·faq-what·faq-payout", () => {
    expect(fallbackFaqs[0].id).toBe("faq-cost");
    expect(fallbackFaqs[1].id).toBe("faq-what");
    expect(fallbackFaqs[2].id).toBe("faq-payout");
    expect(fallbackFaqs.some((f) => f.id === "faq-mlm")).toBe(false);
    expect(fallbackFaqs[0].question).toBe("돈을 내야 하나요?");
  });

  it("Apply 화면에 안심 문구", () => {
    render(<Apply />);
    expect(screen.getByText("상담 신청은 무료이고, 신청한다고 가입·결제가 되지 않아요. 담당자가 하는 일과 수수료를 먼저 설명해 드려요.")).toBeDefined();
  });
});
