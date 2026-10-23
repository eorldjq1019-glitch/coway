import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { WalletCard } from "./WalletCard";
import { IncomeSimulator } from "./IncomeSimulator";
import { KakaoChannelSection } from "./home/ContactSections";
import { ProcessSteps } from "./home/ProcessSteps";
import { resolveCareerScenarios } from "../data/careerScenarios";

let mockConfigData: any = { commission: null, kakaoChannelUrl: null };

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: {
        useQuery: () => ({
          data: mockConfigData,
          isLoading: false,
        }),
      },
      track: {
        useMutation: () => ({ mutate: vi.fn() }),
      },
    },
  },
}));

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({}),
  getVisitorId: () => "test-visitor-id",
}));

describe("PL-HK1 — 관리자·준비 중 문구 걷어내기 및 쉬운 말 검증", () => {
  afterEach(() => {
    cleanup();
    mockConfigData = { commission: null, kakaoChannelUrl: null };
  });

  it("홈 주요 컴포넌트 렌더 결과에 '관리자', '설정 후', '곧 연결' 문구가 없다 (단가·asOf·카카오 URL 모두 빈 설정)", () => {
    mockConfigData = {
      commission: { perUnitKrw: null, asOf: null },
      kakaoChannelUrl: "",
    };

    const { container: walletContainer } = render(<WalletCard sequenceDone={true} />);
    const { container: simulatorContainer } = render(<IncomeSimulator />);
    const { container: kakaoContainer } = render(
      <KakaoChannelSection kakaoChannelUrl={mockConfigData.kakaoChannelUrl} onKakaoClick={vi.fn()} />
    );

    const fullText = [
      walletContainer.textContent,
      simulatorContainer.textContent,
      kakaoContainer.textContent,
    ].join(" ");

    expect(fullText).not.toContain("관리자");
    expect(fullText).not.toContain("설정 후");
    expect(fullText).not.toContain("곧 연결");
  });

  it("카카오 채널 URL 유무에 따른 분기 검증", () => {
    const { container: noUrlContainer } = render(
      <KakaoChannelSection kakaoChannelUrl="" onKakaoClick={vi.fn()} />
    );
    expect(noUrlContainer.textContent).not.toContain("카카오");
    expect(noUrlContainer.textContent).toContain("활동 도구·시작 자료 둘러보기");

    const { container: hasUrlContainer } = render(
      <KakaoChannelSection kakaoChannelUrl="https://pf.kakao.com/test" onKakaoClick={vi.fn()} />
    );
    expect(hasUrlContainer.textContent).toContain("카카오 상담하기");
    const link = hasUrlContainer.querySelector('a[href="https://pf.kakao.com/test"]');
    expect(link).not.toBeNull();
  });

  it("ProcessSteps 및 careerScenarios 쉬운 말 검증", () => {
    const { container } = render(<ProcessSteps />);
    expect(container.textContent).toContain("전용 앱으로 렌탈 접수");
    expect(container.textContent).toContain(
      "고객이 렌탈을 원하면 전용 앱으로 바로 접수해요. 앱 사용법은 담당자가 알려 드려요."
    );
    expect(container.textContent).not.toContain("공식대리점 앱 주문");

    const scenarios = resolveCareerScenarios(undefined);
    expect(scenarios[2].story).toContain("신청 현황 화면");
    expect(scenarios[2].story).not.toContain("고객 포털");
  });
});

